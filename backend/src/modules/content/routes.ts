import { Router } from "express";
import { z } from "zod";
import type { Prisma } from "../../generated/prisma/client";
import { audit, type Actor } from "../../lib/audit";
import type { AppContext, Db } from "../../lib/context";
import { adminRoute, publicRoute } from "../../lib/http";
import { localeSchema, type Locale } from "../../lib/i18n";
import { invalidate, PUBLIC_TTL } from "../../lib/module";
import { cookieNames } from "../../middleware/auth";

/*
 * Editable page content: named blocks per page (home.hero, tea-lounge.intro …).
 * A block value is any JSON per locale: { en: <value>, ne?: <value> } — text, a list, or a Tiptap doc.
 * Small module: schema + repo + service + routes in one file.
 */

const pageName = z.string().regex(/^[a-z][a-z0-9-]{1,40}$/, "lowercase page id, e.g. home or tea-lounge");
const blockKey = z.string().regex(/^[a-zA-Z][a-zA-Z0-9.-]{0,60}$/, "block key, e.g. hero.title");
// z.unknown(), not z.json(): z.json() is recursive and breaks OpenAPI generation. Bodies arrive as parsed JSON anyway.
const blockValue = z
  .object({ en: z.unknown(), ne: z.unknown().optional() })
  .refine((v) => JSON.stringify(v).length <= 200_000, "Block is too large.")
  .meta({ id: "ContentBlockValue" });

const pageParams = z.object({ page: pageName });
const blockParams = z.object({ page: pageName, key: blockKey });

const publicPageSchema = z
  .object({ page: z.string(), blocks: z.record(z.string(), z.unknown()) })
  .meta({ id: "ContentPage" });
const adminPageSchema = z
  .object({
    page: z.string(),
    blocks: z.array(
      z.object({ key: z.string(), value: blockValue, updatedAt: z.date(), updatedBy: z.string().nullable() }),
    ),
  })
  .meta({ id: "AdminContentPage" });

const repo = {
  page: (db: Db, page: string) =>
    db.contentBlock.findMany({
      where: { page },
      orderBy: { key: "asc" },
      include: { updatedBy: { select: { name: true } } },
    }),
  find: (db: Db, page: string, key: string) => db.contentBlock.findUnique({ where: { page_key: { page, key } } }),
  upsert: (db: Db, page: string, key: string, value: Prisma.InputJsonValue, userId: string) =>
    db.contentBlock.upsert({
      where: { page_key: { page, key } },
      create: { page, key, value, updatedById: userId },
      update: { value, updatedById: userId },
    }),
  remove: (db: Db, page: string, key: string) => db.contentBlock.delete({ where: { page_key: { page, key } } }),
};

function pickBlock(value: unknown, locale: Locale): unknown {
  const parsed = blockValue.safeParse(value);
  if (!parsed.success) return null;
  return (locale === "ne" ? parsed.data.ne : undefined) ?? parsed.data.en;
}

export function contentService(ctx: AppContext) {
  const { prisma } = ctx;
  return {
    publicPage: (page: string, locale: Locale) =>
      ctx.cache.wrap(`content:${page}:${locale}`, PUBLIC_TTL, [`content:${page}`], async () => {
        const rows = await repo.page(prisma, page);
        return { page, blocks: Object.fromEntries(rows.map((r) => [r.key, pickBlock(r.value, locale)])) };
      }),
    async adminPage(page: string) {
      const rows = await repo.page(prisma, page);
      return {
        page,
        blocks: rows.map((r) => ({
          key: r.key,
          value: blockValue.parse(r.value),
          updatedAt: r.updatedAt,
          updatedBy: r.updatedBy?.name ?? null,
        })),
      };
    },
    async put(actor: Actor, page: string, key: string, value: z.output<typeof blockValue>) {
      const before = await repo.find(prisma, page, key);
      await prisma.$transaction(async (tx) => {
        const row = await repo.upsert(tx, page, key, value as Prisma.InputJsonValue, actor.id);
        await audit(tx, actor, {
          action: before ? "update" : "create",
          entity: "ContentBlock",
          entityId: row.id,
          before,
          after: row,
        });
      });
      await invalidate(ctx, [`content:${page}`]);
      return this.adminPage(page);
    },
    async remove(actor: Actor, page: string, key: string) {
      const before = await repo.find(prisma, page, key);
      if (!before) return;
      await prisma.$transaction(async (tx) => {
        await repo.remove(tx, page, key);
        await audit(tx, actor, { action: "delete", entity: "ContentBlock", entityId: before.id, before });
      });
      await invalidate(ctx, [`content:${page}`]);
    },
  };
}

export function contentRoutes(ctx: AppContext): Router {
  const router = Router();
  const s = contentService(ctx);
  const csrf = cookieNames(ctx.env.COOKIE_PREFIX).csrf;
  const A = "Admin · Content";

  publicRoute(
    router,
    {
      method: "get",
      path: "/content/:page",
      tag: "Content",
      summary: "Editable text blocks for one page, in the requested language (falls back to English).",
      params: pageParams,
      query: z.object({ locale: localeSchema }),
      response: publicPageSchema,
    },
    ({ params, query }) => s.publicPage(params.page, query.locale),
  );
  adminRoute(
    router,
    csrf,
    "content:manage",
    {
      method: "get",
      path: "/admin/content/:page",
      tag: A,
      summary: "All blocks of a page, both languages.",
      params: pageParams,
      response: adminPageSchema,
    },
    ({ params }) => s.adminPage(params.page),
  );
  adminRoute(
    router,
    csrf,
    "content:manage",
    {
      method: "put",
      path: "/admin/content/:page/:key",
      tag: A,
      summary: "Create or replace one block.",
      params: blockParams,
      body: z.object({ value: blockValue }),
      response: adminPageSchema,
    },
    ({ actor, params, body }) => s.put(actor, params.page, params.key, body.value),
  );
  adminRoute(
    router,
    csrf,
    "content:manage",
    { method: "delete", path: "/admin/content/:page/:key", tag: A, summary: "Remove one block.", params: blockParams },
    ({ actor, params }) => s.remove(actor, params.page, params.key),
  );
  return router;
}
