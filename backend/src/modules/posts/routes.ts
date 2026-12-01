import { Router } from "express";
import { z } from "zod";
import { patchOf } from "../../lib/patch-schema";
import type { Prisma } from "../../generated/prisma/client";
import { audit, type Actor } from "../../lib/audit";
import type { AppContext, Db } from "../../lib/context";
import { conflict, isUniqueViolation, notFound } from "../../lib/errors";
import { adminRoute, idParams, publicRoute, slugParams, slugSchema } from "../../lib/http";
import {
  localeSchema,
  localizedDocSchema,
  localizedSchema,
  pick,
  pickDoc,
  readLocalized,
  type Locale,
} from "../../lib/i18n";
import { invalidate, PUBLIC_TTL } from "../../lib/module";
import { pageArgs, pageOf, pageQuerySchema, toPage, type PageQuery } from "../../lib/pagination";
import { cookieNames } from "../../middleware/auth";
import { publicImageSchema } from "../media/shared";

/* Journal (blog). Small module: schema + repo + service + routes in one file. */

const postBody = z
  .object({
    slug: slugSchema,
    title: localizedSchema,
    excerpt: localizedSchema,
    body: localizedDocSchema,
    coverMediaId: z.string().min(1).max(64).nullable().optional(),
    authorName: z.string().trim().min(2).max(120),
    /** null = draft. A future date schedules it. */
    publishedAt: z.coerce.date().nullable().optional(),
  })
  .meta({ id: "PostInput" });
const postUpdateBody = patchOf(postBody).meta({ id: "PostUpdate" });

const postSummarySchema = z
  .object({
    id: z.string(),
    slug: z.string(),
    title: z.string(),
    excerpt: z.string(),
    // Explicit union: `.nullable()` on a registered schema renders as allOf[$ref, null] = never null in clients.
    cover: z.union([publicImageSchema, z.null()]),
    authorName: z.string(),
    publishedAt: z.date(),
  })
  .meta({ id: "PostSummary" });
const postPublicSchema = postSummarySchema.extend({ body: z.record(z.string(), z.unknown()) }).meta({ id: "Post" });

const postAdminSchema = z
  .object({
    id: z.string(),
    slug: z.string(),
    title: localizedSchema,
    excerpt: localizedSchema,
    body: localizedDocSchema,
    coverMediaId: z.string().nullable(),
    authorName: z.string(),
    publishedAt: z.date().nullable(),
    updatedAt: z.date(),
  })
  .meta({ id: "AdminPost" });

const coverInclude = { cover: { select: { url: true, alt: true, width: true, height: true } } };

const repo = {
  publishedPage: (db: Db, q: PageQuery, now: Date) =>
    db.post.findMany({
      where: { publishedAt: { lte: now } },
      include: coverInclude,
      ...pageArgs(q),
      orderBy: [{ publishedAt: "desc" }, { id: "desc" }],
    }),
  publishedBySlug: (db: Db, slug: string, now: Date) =>
    db.post.findFirst({ where: { slug, publishedAt: { lte: now } }, include: coverInclude }),
  adminPage: (db: Db, q: PageQuery) => db.post.findMany(pageArgs(q)),
  find: (db: Db, id: string) => db.post.findUnique({ where: { id } }),
  create: (db: Db, data: Prisma.PostUncheckedCreateInput) => db.post.create({ data }),
  update: (db: Db, id: string, data: Prisma.PostUncheckedUpdateInput) => db.post.update({ where: { id }, data }),
  remove: (db: Db, id: string) => db.post.delete({ where: { id } }),
};

type PublicRow = NonNullable<Awaited<ReturnType<typeof repo.publishedBySlug>>>;
const summary = (p: PublicRow, locale: Locale) => ({
  id: p.id,
  slug: p.slug,
  title: pick(p.title, locale),
  excerpt: pick(p.excerpt, locale),
  cover: p.cover
    ? { url: p.cover.url, alt: pick(p.cover.alt, locale), width: p.cover.width, height: p.cover.height }
    : null,
  authorName: p.authorName,
  publishedAt: p.publishedAt ?? new Date(0),
});
const toAdmin = (p: NonNullable<Awaited<ReturnType<typeof repo.find>>>) => ({
  id: p.id,
  slug: p.slug,
  title: readLocalized(p.title),
  excerpt: readLocalized(p.excerpt),
  body: localizedDocSchema.parse(p.body),
  coverMediaId: p.coverMediaId,
  authorName: p.authorName,
  publishedAt: p.publishedAt,
  updatedAt: p.updatedAt,
});

export function postsService(ctx: AppContext) {
  const { prisma } = ctx;
  const TAGS = ["posts"];
  async function mutate<T>(fn: () => Promise<T>) {
    try {
      const out = await fn();
      await invalidate(ctx, TAGS);
      return out;
    } catch (err) {
      if (isUniqueViolation(err)) throw conflict("Another story already uses that web address (slug).");
      throw err;
    }
  }
  async function existing(id: string) {
    const p = await repo.find(prisma, id);
    if (!p) throw notFound("Story");
    return p;
  }
  return {
    // Not cached: scheduled posts appear on time without a cache bust. Frontend ISR caches the page instead.
    publicPage: async (q: PageQuery, locale: Locale) => {
      const page = toPage(await repo.publishedPage(prisma, q, ctx.now()), q.limit);
      return { data: page.data.map((p) => summary(p, locale)), nextCursor: page.nextCursor };
    },
    publicOne: (slug: string, locale: Locale) =>
      ctx.cache.wrap(`posts:${slug}:${locale}`, PUBLIC_TTL, TAGS, async () => {
        const p = await repo.publishedBySlug(prisma, slug, ctx.now());
        if (!p) throw notFound("Story");
        return { ...summary(p, locale), body: pickDoc(p.body, locale) };
      }),
    adminPage: async (q: PageQuery) => {
      const page = toPage(await repo.adminPage(prisma, q), q.limit);
      return { data: page.data.map(toAdmin), nextCursor: page.nextCursor };
    },
    create: (actor: Actor, input: z.output<typeof postBody>) =>
      mutate(async () => {
        const p = await prisma.$transaction(async (tx) => {
          const row = await repo.create(tx, {
            ...input,
            body: input.body as Prisma.InputJsonValue,
            coverMediaId: input.coverMediaId ?? null,
            publishedAt: input.publishedAt ?? null,
          });
          await audit(tx, actor, { action: "create", entity: "Post", entityId: row.id, after: row });
          return row;
        });
        return toAdmin(p);
      }),
    async update(actor: Actor, id: string, input: z.output<typeof postUpdateBody>) {
      const before = await existing(id);
      return mutate(async () => {
        const p = await prisma.$transaction(async (tx) => {
          const { body, ...rest } = input;
          const row = await repo.update(tx, id, { ...rest, ...(body ? { body: body as Prisma.InputJsonValue } : {}) });
          await audit(tx, actor, { action: "update", entity: "Post", entityId: id, before, after: row });
          return row;
        });
        return toAdmin(p);
      });
    },
    async remove(actor: Actor, id: string) {
      const before = await existing(id);
      await mutate(() =>
        prisma.$transaction(async (tx) => {
          await repo.remove(tx, id);
          await audit(tx, actor, { action: "delete", entity: "Post", entityId: id, before });
        }),
      );
    },
  };
}

export function postsRoutes(ctx: AppContext): Router {
  const router = Router();
  const s = postsService(ctx);
  const csrf = cookieNames(ctx.env.COOKIE_PREFIX).csrf;
  const A = "Admin · Journal";

  publicRoute(
    router,
    {
      method: "get",
      path: "/posts",
      tag: "Journal",
      summary: "Published stories, newest first.",
      query: pageQuerySchema.extend({ locale: localeSchema }),
      response: pageOf(postSummarySchema, "PostPage"),
    },
    ({ query }) => s.publicPage(query, query.locale),
  );
  publicRoute(
    router,
    {
      method: "get",
      path: "/posts/:slug",
      tag: "Journal",
      summary: "One published story.",
      params: slugParams,
      query: z.object({ locale: localeSchema }),
      response: postPublicSchema,
    },
    ({ params, query }) => s.publicOne(params.slug, query.locale),
  );
  adminRoute(
    router,
    csrf,
    "content:manage",
    {
      method: "get",
      path: "/admin/posts",
      tag: A,
      summary: "All stories incl. drafts.",
      query: pageQuerySchema,
      response: pageOf(postAdminSchema, "AdminPostPage"),
    },
    ({ query }) => s.adminPage(query),
  );
  adminRoute(
    router,
    csrf,
    "content:manage",
    {
      method: "post",
      path: "/admin/posts",
      tag: A,
      summary: "Create a story.",
      body: postBody,
      response: postAdminSchema,
      status: 201,
    },
    ({ actor, body }) => s.create(actor, body),
  );
  adminRoute(
    router,
    csrf,
    "content:manage",
    {
      method: "patch",
      path: "/admin/posts/:id",
      tag: A,
      summary: "Edit, publish or unpublish a story.",
      params: idParams,
      body: postUpdateBody,
      response: postAdminSchema,
    },
    ({ actor, params, body }) => s.update(actor, params.id, body),
  );
  adminRoute(
    router,
    csrf,
    "content:manage",
    { method: "delete", path: "/admin/posts/:id", tag: A, summary: "Delete a story.", params: idParams },
    ({ actor, params }) => s.remove(actor, params.id),
  );
  return router;
}
