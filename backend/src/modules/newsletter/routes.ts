import { Router } from "express";
import { z } from "zod";
import type { AppContext, Db } from "../../lib/context";
import { randomToken } from "../../lib/crypto";
import { notFound } from "../../lib/errors";
import { adminRoute, publicRoute } from "../../lib/http";
import { localeSchema, type Locale } from "../../lib/i18n";
import { formLimiter } from "../../lib/module";
import { pageArgs, pageOf, pageQuerySchema, toPage, type PageQuery } from "../../lib/pagination";
import { cookieNames } from "../../middleware/auth";
import { emailSchema } from "../auth/schema";

/*
 * Newsletter with double opt-in. The subscribe endpoint always answers the same way, so it can't be used
 * to discover who is subscribed. Small module in one file.
 */

const subscribeBody = z
  .object({ email: emailSchema, locale: localeSchema, website: z.string().max(200).optional() })
  .meta({ id: "SubscribeInput" });
const tokenQuery = z.object({ token: z.string().min(20).max(100) });

const subscriberSchema = z
  .object({
    id: z.string(),
    email: z.string(),
    locale: z.string(),
    confirmedAt: z.date().nullable(),
    unsubscribedAt: z.date().nullable(),
    createdAt: z.date(),
  })
  .meta({ id: "Subscriber" });

const repo = {
  byEmail: (db: Db, email: string) => db.subscriber.findUnique({ where: { email } }),
  byToken: (db: Db, confirmToken: string) => db.subscriber.findUnique({ where: { confirmToken } }),
  upsertPending: (db: Db, email: string, locale: Locale, token: string) =>
    db.subscriber.upsert({
      where: { email },
      create: { email, locale, confirmToken: token },
      update: { locale, confirmToken: token, unsubscribedAt: null },
    }),
  confirm: (db: Db, id: string, at: Date) =>
    db.subscriber.update({ where: { id }, data: { confirmedAt: at, unsubscribedAt: null } }),
  unsubscribe: (db: Db, id: string, at: Date) => db.subscriber.update({ where: { id }, data: { unsubscribedAt: at } }),
  page: (db: Db, q: PageQuery) =>
    db.subscriber.findMany({
      select: { id: true, email: true, locale: true, confirmedAt: true, unsubscribedAt: true, createdAt: true },
      ...pageArgs(q),
    }),
};

export function newsletterService(ctx: AppContext) {
  const { prisma, env } = ctx;
  return {
    async subscribe(input: z.output<typeof subscribeBody>) {
      if (input.website) return;
      const existing = await repo.byEmail(prisma, input.email);
      if (existing?.confirmedAt && !existing.unsubscribedAt) return; // already subscribed: same answer, no email
      // The token stays valid for confirm + unsubscribe links (one per subscriber, rotated on re-subscribe).
      const token = randomToken();
      await repo.upsertPending(prisma, input.email, input.locale, token);
      const prefix = input.locale === "ne" ? "/ne" : "";
      await ctx.mail.enqueue({
        template: "newsletterConfirm",
        to: input.email,
        locale: input.locale,
        data: { confirmUrl: `${env.FRONTEND_URL}${prefix}/newsletter/confirm?token=${token}` },
      });
    },
    async confirm(token: string) {
      const sub = await repo.byToken(prisma, token);
      if (!sub) throw notFound("Subscription link");
      if (!sub.confirmedAt || sub.unsubscribedAt) await repo.confirm(prisma, sub.id, ctx.now());
    },
    async unsubscribe(token: string) {
      const sub = await repo.byToken(prisma, token);
      if (!sub) throw notFound("Subscription link");
      if (!sub.unsubscribedAt) await repo.unsubscribe(prisma, sub.id, ctx.now());
    },
    adminPage: async (q: PageQuery) => toPage(await repo.page(prisma, q), q.limit),
  };
}

export function newsletterRoutes(ctx: AppContext): Router {
  const router = Router();
  const s = newsletterService(ctx);
  const ok = z.object({ ok: z.literal(true) });

  publicRoute(
    router,
    {
      method: "post",
      path: "/newsletter",
      tag: "Newsletter",
      summary: "Subscribe (double opt-in: a confirmation link is emailed).",
      body: subscribeBody,
      response: z.object({ received: z.literal(true) }),
      status: 202,
      before: [formLimiter(ctx, "newsletter")],
    },
    async ({ body }) => {
      await s.subscribe(body);
      return { received: true as const };
    },
  );
  publicRoute(
    router,
    {
      method: "post",
      path: "/newsletter/confirm",
      tag: "Newsletter",
      summary: "Confirm a subscription from the email link.",
      body: tokenQuery,
      response: ok,
    },
    async ({ body }) => {
      await s.confirm(body.token);
      return { ok: true as const };
    },
  );
  publicRoute(
    router,
    {
      method: "post",
      path: "/newsletter/unsubscribe",
      tag: "Newsletter",
      summary: "Unsubscribe with the link token.",
      body: tokenQuery,
      response: ok,
    },
    async ({ body }) => {
      await s.unsubscribe(body.token);
      return { ok: true as const };
    },
  );
  adminRoute(
    router,
    cookieNames(ctx.env.COOKIE_PREFIX).csrf,
    "subscribers:read",
    {
      method: "get",
      path: "/admin/subscribers",
      tag: "Admin · Newsletter",
      summary: "Subscribers, newest first.",
      query: pageQuerySchema,
      response: pageOf(subscriberSchema, "SubscriberPage"),
    },
    ({ query }) => s.adminPage(query),
  );
  return router;
}
