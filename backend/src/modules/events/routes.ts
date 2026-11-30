import { Router } from "express";
import { z } from "zod";
import type { EventInquiry } from "../../generated/prisma/client";
import { EventType, InquiryStatus } from "../../generated/prisma/enums";
import { audit, type Actor } from "../../lib/audit";
import type { AppContext, Db } from "../../lib/context";
import { dateOnly, isoDateSchema, isoOf, todayInNepal } from "../../lib/dates";
import { AppError, ErrorCode, notFound } from "../../lib/errors";
import { adminRoute, idParams, publicRoute } from "../../lib/http";
import { localeSchema } from "../../lib/i18n";
import { formLimiter } from "../../lib/module";
import { pageArgs, pageOf, pageQuerySchema, toPage, type PageQuery } from "../../lib/pagination";
import { cookieNames } from "../../middleware/auth";
import { emailSchema } from "../auth/schema";

/* Private dining & events enquiries. Small module in one file. */

const phone = z
  .string()
  .trim()
  .regex(/^\+?[0-9 ()-]{7,20}$/, "Add a phone number with country code, e.g. +977 98…");

const inquiryBody = z
  .object({
    type: z.enum(EventType),
    date: isoDateSchema.nullable().optional(),
    guests: z.number().int().min(1).max(500),
    name: z.string().trim().min(2).max(120),
    email: emailSchema,
    phone,
    message: z.string().trim().min(10, "Tell us a little about your plans (10+ characters).").max(4000),
    locale: localeSchema,
    /** Honeypot: hidden field; humans leave it empty. */
    website: z.string().max(200).optional(),
  })
  .meta({ id: "EventInquiryInput" });

const receivedSchema = z.object({ received: z.literal(true) }).meta({ id: "Received" });

const inquiryAdminSchema = z
  .object({
    id: z.string(),
    type: z.enum(EventType),
    date: z.date().nullable(),
    guests: z.number().int(),
    name: z.string(),
    email: z.string(),
    phone: z.string(),
    message: z.string(),
    locale: z.string(),
    status: z.enum(InquiryStatus),
    staffNotes: z.string().nullable(),
    createdAt: z.date(),
  })
  .meta({ id: "AdminEventInquiry" });

const inquiryUpdateBody = z
  .object({ status: z.enum(InquiryStatus).optional(), staffNotes: z.string().max(4000).nullable().optional() })
  .refine((b) => b.status !== undefined || b.staffNotes !== undefined, "Nothing to change.")
  .meta({ id: "EventInquiryUpdate" });

const repo = {
  create: (db: Db, data: Omit<EventInquiry, "id" | "status" | "staffNotes" | "createdAt" | "updatedAt">) =>
    db.eventInquiry.create({ data }),
  page: (db: Db, q: PageQuery & { status?: InquiryStatus | undefined }) =>
    db.eventInquiry.findMany({ where: q.status ? { status: q.status } : {}, ...pageArgs(q) }),
  find: (db: Db, id: string) => db.eventInquiry.findUnique({ where: { id } }),
  update: (db: Db, id: string, data: { status?: InquiryStatus; staffNotes?: string | null }) =>
    db.eventInquiry.update({ where: { id }, data }),
};

const typeLabel: Record<EventType, string> = {
  WEDDING: "Wedding",
  CORPORATE: "Corporate",
  PRIVATE_DINING: "Private dining",
  BIRTHDAY: "Birthday",
  OTHER: "Other",
};

export function eventsService(ctx: AppContext) {
  const { prisma, env } = ctx;
  return {
    async submit(input: z.output<typeof inquiryBody>) {
      if (input.website) return; // bot: accept silently, store nothing
      if (input.date && input.date < todayInNepal(ctx.now())) {
        throw new AppError(
          ErrorCode.VALIDATION_FAILED,
          400,
          "That date has passed. Choose a future date or leave it empty.",
          [{ path: "date", message: "Date is in the past." }],
        );
      }
      const row = await repo.create(prisma, {
        type: input.type,
        date: input.date ? dateOnly(input.date) : null,
        guests: input.guests,
        name: input.name,
        email: input.email,
        phone: input.phone,
        message: input.message,
        locale: input.locale,
      });
      const data = {
        name: row.name,
        type: typeLabel[row.type],
        date: row.date ? isoOf(row.date) : null,
        guests: row.guests,
        email: row.email,
        phone: row.phone,
        message: row.message,
        adminUrl: `${env.FRONTEND_URL}/admin/dining-events?inquiry=${row.id}`,
      };
      await ctx.mail.enqueue({ template: "inquiryReceived", to: row.email, locale: input.locale, data });
      if (env.STAFF_NOTIFY_EMAIL) {
        await ctx.mail.enqueue({ template: "inquiryAlert", to: env.STAFF_NOTIFY_EMAIL, locale: "en", data });
      }
    },
    adminPage: async (q: PageQuery & { status?: InquiryStatus | undefined }) =>
      toPage(await repo.page(prisma, q), q.limit),
    async update(actor: Actor, id: string, input: z.output<typeof inquiryUpdateBody>) {
      const before = await repo.find(prisma, id);
      if (!before) throw notFound("Enquiry");
      return prisma.$transaction(async (tx) => {
        const after = await repo.update(tx, id, {
          ...(input.status ? { status: input.status } : {}),
          ...(input.staffNotes !== undefined ? { staffNotes: input.staffNotes } : {}),
        });
        await audit(tx, actor, { action: "update", entity: "EventInquiry", entityId: id, before, after });
        return after;
      });
    },
  };
}

export function eventsRoutes(ctx: AppContext): Router {
  const router = Router();
  const s = eventsService(ctx);
  const csrf = cookieNames(ctx.env.COOKIE_PREFIX).csrf;
  const A = "Admin · Enquiries";

  publicRoute(
    router,
    {
      method: "post",
      path: "/events/inquiries",
      tag: "Events",
      summary: "Send a private dining / wedding / event enquiry. Emails the guest a confirmation.",
      body: inquiryBody,
      response: receivedSchema,
      status: 202,
      before: [formLimiter(ctx, "events")],
    },
    async ({ body }) => {
      await s.submit(body);
      return { received: true as const };
    },
  );
  adminRoute(
    router,
    csrf,
    "inquiries:manage",
    {
      method: "get",
      path: "/admin/inquiries",
      tag: A,
      summary: "Event enquiries, newest first.",
      query: pageQuerySchema.extend({ status: z.enum(InquiryStatus).optional() }),
      response: pageOf(inquiryAdminSchema, "AdminEventInquiryPage"),
    },
    ({ query }) => s.adminPage(query),
  );
  adminRoute(
    router,
    csrf,
    "inquiries:manage",
    {
      method: "patch",
      path: "/admin/inquiries/:id",
      tag: A,
      summary: "Update status or notes.",
      params: idParams,
      body: inquiryUpdateBody,
      response: inquiryAdminSchema,
    },
    ({ actor, params, body }) => s.update(actor, params.id, body),
  );
  return router;
}
