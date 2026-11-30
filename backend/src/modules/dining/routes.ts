import { Router } from "express";
import { z } from "zod";
import type { DiningReservation } from "../../generated/prisma/client";
import { DiningMeal, ReservationStatus } from "../../generated/prisma/enums";
import { audit, type Actor } from "../../lib/audit";
import type { AppContext, Db } from "../../lib/context";
import { addDaysIso, dateOnly, isoDateSchema, isoOf, todayInNepal } from "../../lib/dates";
import { AppError, ErrorCode, notFound } from "../../lib/errors";
import { adminRoute, idParams, publicRoute } from "../../lib/http";
import { localeSchema } from "../../lib/i18n";
import { formLimiter } from "../../lib/module";
import { pageArgs, pageOf, pageQuerySchema, toPage } from "../../lib/pagination";
import { cookieNames } from "../../middleware/auth";
import { emailSchema } from "../auth/schema";
import { readSettings } from "../settings/service";

/* Restaurant table requests (breakfast, lunch, dinner, open BBQ). Small module in one file. */

const MAX_DAYS_AHEAD = 180;
const time = z.string().regex(/^([01]\d|2[0-3]):[0-5]\d$/, "Use 24-hour HH:MM, e.g. 19:30");

const reservationBody = z
  .object({
    date: isoDateSchema,
    time,
    meal: z.enum(DiningMeal),
    guests: z.number().int().min(1).max(40),
    name: z.string().trim().min(2).max(120),
    phone: z
      .string()
      .trim()
      .regex(/^\+?[0-9 ()-]{7,20}$/, "Add a phone number, e.g. +977 98…"),
    email: emailSchema.optional(),
    notes: z.string().trim().max(1000).optional(),
    locale: localeSchema,
    website: z.string().max(200).optional(),
  })
  .meta({ id: "DiningReservationInput" });

const reservationAdminSchema = z
  .object({
    id: z.string(),
    date: z.date(),
    time: z.string(),
    meal: z.enum(DiningMeal),
    guests: z.number().int(),
    name: z.string(),
    phone: z.string(),
    email: z.string().nullable(),
    notes: z.string().nullable(),
    locale: z.string(),
    status: z.enum(ReservationStatus),
    staffNotes: z.string().nullable(),
    createdAt: z.date(),
  })
  .meta({ id: "AdminDiningReservation" });

const reservationUpdateBody = z
  .object({ status: z.enum(ReservationStatus).optional(), staffNotes: z.string().max(2000).nullable().optional() })
  .refine((b) => b.status !== undefined || b.staffNotes !== undefined, "Nothing to change.")
  .meta({ id: "DiningReservationUpdate" });

const adminQuery = pageQuerySchema.extend({
  status: z.enum(ReservationStatus).optional(),
  date: isoDateSchema.optional(),
});

const repo = {
  create: (db: Db, data: Omit<DiningReservation, "id" | "status" | "staffNotes" | "createdAt" | "updatedAt">) =>
    db.diningReservation.create({ data }),
  page: (db: Db, q: z.output<typeof adminQuery>) =>
    db.diningReservation.findMany({
      where: { ...(q.status ? { status: q.status } : {}), ...(q.date ? { date: dateOnly(q.date) } : {}) },
      ...pageArgs(q),
    }),
  find: (db: Db, id: string) => db.diningReservation.findUnique({ where: { id } }),
  update: (db: Db, id: string, data: { status?: ReservationStatus; staffNotes?: string | null }) =>
    db.diningReservation.update({ where: { id }, data }),
};

const mealLabel: Record<DiningMeal, string> = {
  BREAKFAST: "Breakfast",
  LUNCH: "Lunch",
  DINNER: "Dinner",
  BBQ: "Open BBQ",
};
const fail = (path: string, message: string) =>
  new AppError(ErrorCode.VALIDATION_FAILED, 400, message, [{ path, message }]);

export function diningService(ctx: AppContext) {
  const { prisma, env } = ctx;
  return {
    async submit(input: z.output<typeof reservationBody>) {
      if (input.website) return;
      const today = todayInNepal(ctx.now());
      if (input.date < today) throw fail("date", "That date has passed. Choose today or a later date.");
      if (input.date > addDaysIso(today, MAX_DAYS_AHEAD)) {
        throw fail("date", "We take table requests up to six months ahead. For later dates, message us on WhatsApp.");
      }
      const { dining } = await readSettings(prisma);
      if (input.meal === "BBQ") {
        const weekday = new Date(`${input.date}T00:00:00Z`).getUTCDay();
        if (!dining.bbqNights.includes(weekday))
          throw fail("date", "Open BBQ isn't on that night. Pick a BBQ night or book dinner.");
      }
      const window =
        input.meal === "BREAKFAST" ? dining.breakfast : input.meal === "LUNCH" ? dining.lunch : dining.dinner;
      if (input.time < window.from || input.time > window.to) {
        throw fail(
          "time",
          `We serve ${mealLabel[input.meal].toLowerCase()} ${window.from}–${window.to}. Pick a time in that window.`,
        );
      }
      const row = await repo.create(prisma, {
        date: dateOnly(input.date),
        time: input.time,
        meal: input.meal,
        guests: input.guests,
        name: input.name,
        phone: input.phone,
        email: input.email ?? null,
        notes: input.notes ?? null,
        locale: input.locale,
      });
      const data = {
        name: row.name,
        date: isoOf(row.date),
        time: row.time,
        meal: mealLabel[row.meal],
        guests: row.guests,
        phone: row.phone,
        notes: row.notes,
        adminUrl: `${env.FRONTEND_URL}/admin/dining-events?reservation=${row.id}`,
      };
      if (row.email) await ctx.mail.enqueue({ template: "diningReceived", to: row.email, locale: input.locale, data });
      if (env.STAFF_NOTIFY_EMAIL) {
        await ctx.mail.enqueue({ template: "diningAlert", to: env.STAFF_NOTIFY_EMAIL, locale: "en", data });
      }
    },
    adminPage: async (q: z.output<typeof adminQuery>) => toPage(await repo.page(prisma, q), q.limit),
    async update(actor: Actor, id: string, input: z.output<typeof reservationUpdateBody>) {
      const before = await repo.find(prisma, id);
      if (!before) throw notFound("Reservation");
      return prisma.$transaction(async (tx) => {
        const after = await repo.update(tx, id, {
          ...(input.status ? { status: input.status } : {}),
          ...(input.staffNotes !== undefined ? { staffNotes: input.staffNotes } : {}),
        });
        await audit(tx, actor, { action: "update", entity: "DiningReservation", entityId: id, before, after });
        return after;
      });
    },
  };
}

export function diningRoutes(ctx: AppContext): Router {
  const router = Router();
  const s = diningService(ctx);
  const csrf = cookieNames(ctx.env.COOKIE_PREFIX).csrf;
  const A = "Admin · Dining";

  publicRoute(
    router,
    {
      method: "post",
      path: "/dining/reservations",
      tag: "Dining",
      summary: "Request a table. Checked against meal hours and BBQ nights from settings.",
      body: reservationBody,
      response: z.object({ received: z.literal(true) }),
      status: 202,
      before: [formLimiter(ctx, "dining")],
    },
    async ({ body }) => {
      await s.submit(body);
      return { received: true as const };
    },
  );
  adminRoute(
    router,
    csrf,
    "dining:manage",
    {
      method: "get",
      path: "/admin/dining/reservations",
      tag: A,
      summary: "Table requests; filter by date or status.",
      query: adminQuery,
      response: pageOf(reservationAdminSchema, "AdminDiningReservationPage"),
    },
    ({ query }) => s.adminPage(query),
  );
  adminRoute(
    router,
    csrf,
    "dining:manage",
    {
      method: "patch",
      path: "/admin/dining/reservations/:id",
      tag: A,
      summary: "Confirm, decline or add notes.",
      params: idParams,
      body: reservationUpdateBody,
      response: reservationAdminSchema,
    },
    ({ actor, params, body }) => s.update(actor, params.id, body),
  );
  return router;
}
