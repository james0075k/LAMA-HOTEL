import { Router } from "express";
import { z } from "zod";
import { patchOf } from "../../lib/patch-schema";
import type { Prisma, Review } from "../../generated/prisma/client";
import { ReviewSource } from "../../generated/prisma/enums";
import { audit, type Actor } from "../../lib/audit";
import type { AppContext, Db } from "../../lib/context";
import { notFound } from "../../lib/errors";
import { adminRoute, idParams, publicRoute } from "../../lib/http";
import { invalidate } from "../../lib/module";
import { pageArgs, pageOf, pageQuerySchema, toPage, type PageQuery } from "../../lib/pagination";
import { cookieNames } from "../../middleware/auth";

/* Guest reviews. Only real reviews are entered (content voice: never invented). Small module in one file. */

const reviewBody = z
  .object({
    author: z.string().trim().min(1).max(120),
    country: z.string().trim().max(60).nullable().optional(),
    rating: z.number().int().min(1).max(5),
    title: z.string().trim().max(160).nullable().optional(),
    body: z.string().trim().min(10).max(5000),
    source: z.enum(ReviewSource),
    published: z.boolean().default(false),
    stayedAt: z.iso.date().nullable().optional(),
    bookingId: z.string().max(64).nullable().optional(),
  })
  .meta({ id: "ReviewInput" });
const reviewUpdateBody = patchOf(reviewBody).meta({ id: "ReviewUpdate" });

const reviewPublicSchema = z
  .object({
    id: z.string(),
    author: z.string(),
    country: z.string().nullable(),
    rating: z.number().int(),
    title: z.string().nullable(),
    body: z.string(),
    source: z.enum(ReviewSource),
    stayedAt: z.date().nullable(),
  })
  .meta({ id: "Review" });
const reviewAdminSchema = reviewPublicSchema
  .extend({ published: z.boolean(), bookingId: z.string().nullable(), createdAt: z.date() })
  .meta({ id: "AdminReview" });
const reviewSummarySchema = z
  .object({ count: z.number().int(), average: z.number().nullable() })
  .meta({ id: "ReviewSummary" });

const repo = {
  publishedPage: (db: Db, q: PageQuery) => db.review.findMany({ where: { published: true }, ...pageArgs(q) }),
  summary: (db: Db) => db.review.aggregate({ where: { published: true }, _count: true, _avg: { rating: true } }),
  allPage: (db: Db, q: PageQuery & { published?: boolean | undefined }) =>
    db.review.findMany({ where: q.published === undefined ? {} : { published: q.published }, ...pageArgs(q) }),
  find: (db: Db, id: string) => db.review.findUnique({ where: { id } }),
  create: (db: Db, data: Prisma.ReviewUncheckedCreateInput) => db.review.create({ data }),
  update: (db: Db, id: string, data: Prisma.ReviewUncheckedUpdateInput) => db.review.update({ where: { id }, data }),
  remove: (db: Db, id: string) => db.review.delete({ where: { id } }),
};

const toPublic = (r: Review) => ({
  id: r.id,
  author: r.author,
  country: r.country,
  rating: r.rating,
  title: r.title,
  body: r.body,
  source: r.source,
  stayedAt: r.stayedAt,
});
const toAdmin = (r: Review) => ({
  ...toPublic(r),
  published: r.published,
  bookingId: r.bookingId,
  createdAt: r.createdAt,
});
const dateOrNull = (d: string | null | undefined) =>
  d === undefined ? undefined : d === null ? null : new Date(`${d}T00:00:00Z`);

export function reviewsService(ctx: AppContext) {
  const { prisma } = ctx;
  const TAGS = ["reviews"];
  async function existing(id: string) {
    const r = await repo.find(prisma, id);
    if (!r) throw notFound("Review");
    return r;
  }
  return {
    publicPage: (q: PageQuery) =>
      ctx.cache.wrap(`reviews:${q.cursor ?? "first"}:${String(q.limit)}`, 300, TAGS, async () => {
        const page = toPage(await repo.publishedPage(prisma, q), q.limit);
        return { data: page.data.map(toPublic), nextCursor: page.nextCursor };
      }),
    summary: () =>
      ctx.cache.wrap("reviews:summary", 300, TAGS, async () => {
        const a = await repo.summary(prisma);
        return { count: a._count, average: a._avg.rating === null ? null : Math.round(a._avg.rating * 10) / 10 };
      }),
    adminPage: async (q: PageQuery & { published?: boolean | undefined }) => {
      const page = toPage(await repo.allPage(prisma, q), q.limit);
      return { data: page.data.map(toAdmin), nextCursor: page.nextCursor };
    },
    async create(actor: Actor, input: z.output<typeof reviewBody>) {
      const r = await prisma.$transaction(async (tx) => {
        const row = await repo.create(tx, {
          ...input,
          country: input.country ?? null,
          title: input.title ?? null,
          bookingId: input.bookingId ?? null,
          stayedAt: dateOrNull(input.stayedAt) ?? null,
        });
        await audit(tx, actor, { action: "create", entity: "Review", entityId: row.id, after: row });
        return row;
      });
      await invalidate(ctx, TAGS);
      return toAdmin(r);
    },
    async update(actor: Actor, id: string, input: z.output<typeof reviewUpdateBody>) {
      const before = await existing(id);
      const { stayedAt, ...rest } = input;
      const r = await prisma.$transaction(async (tx) => {
        const row = await repo.update(tx, id, {
          ...rest,
          ...(stayedAt === undefined ? {} : { stayedAt: dateOrNull(stayedAt) }),
        });
        await audit(tx, actor, { action: "update", entity: "Review", entityId: id, before, after: row });
        return row;
      });
      await invalidate(ctx, TAGS);
      return toAdmin(r);
    },
    async remove(actor: Actor, id: string) {
      const before = await existing(id);
      await prisma.$transaction(async (tx) => {
        await repo.remove(tx, id);
        await audit(tx, actor, { action: "delete", entity: "Review", entityId: id, before });
      });
      await invalidate(ctx, TAGS);
    },
  };
}

export function reviewsRoutes(ctx: AppContext): Router {
  const router = Router();
  const s = reviewsService(ctx);
  const csrf = cookieNames(ctx.env.COOKIE_PREFIX).csrf;
  const A = "Admin · Reviews";

  publicRoute(
    router,
    {
      method: "get",
      path: "/reviews",
      tag: "Reviews",
      summary: "Published guest reviews, newest first.",
      query: pageQuerySchema,
      response: pageOf(reviewPublicSchema, "ReviewPage"),
    },
    ({ query }) => s.publicPage(query),
  );
  publicRoute(
    router,
    {
      method: "get",
      path: "/reviews/summary",
      tag: "Reviews",
      summary: "Count and average rating of published reviews.",
      response: reviewSummarySchema,
    },
    () => s.summary(),
  );
  adminRoute(
    router,
    csrf,
    "reviews:manage",
    {
      method: "get",
      path: "/admin/reviews",
      tag: A,
      summary: "All reviews; filter by published.",
      query: pageQuerySchema.extend({ published: z.stringbool().optional() }),
      response: pageOf(reviewAdminSchema, "AdminReviewPage"),
    },
    ({ query }) => s.adminPage(query),
  );
  adminRoute(
    router,
    csrf,
    "reviews:manage",
    {
      method: "post",
      path: "/admin/reviews",
      tag: A,
      summary: "Add a real guest review.",
      body: reviewBody,
      response: reviewAdminSchema,
      status: 201,
    },
    ({ actor, body }) => s.create(actor, body),
  );
  adminRoute(
    router,
    csrf,
    "reviews:manage",
    {
      method: "patch",
      path: "/admin/reviews/:id",
      tag: A,
      summary: "Edit, publish or hide a review.",
      params: idParams,
      body: reviewUpdateBody,
      response: reviewAdminSchema,
    },
    ({ actor, params, body }) => s.update(actor, params.id, body),
  );
  adminRoute(
    router,
    csrf,
    "reviews:manage",
    { method: "delete", path: "/admin/reviews/:id", tag: A, summary: "Delete a review.", params: idParams },
    ({ actor, params }) => s.remove(actor, params.id),
  );
  return router;
}
