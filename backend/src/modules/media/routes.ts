import { createHash } from "node:crypto";
import { Router } from "express";
import { z } from "zod";
import type { Media, Prisma } from "../../generated/prisma/client";
import { audit, type Actor } from "../../lib/audit";
import type { AppContext, Db } from "../../lib/context";
import { AppError, ErrorCode, conflict, isUniqueViolation, notFound } from "../../lib/errors";
import { adminRoute, idParams } from "../../lib/http";
import { localizedSchema, readLocalized } from "../../lib/i18n";
import { invalidate } from "../../lib/module";
import { pageArgs, pageOf, pageQuerySchema, toPage, type PageQuery } from "../../lib/pagination";
import { cookieNames } from "../../middleware/auth";

/*
 * Media library. Browsers upload straight to Cloudinary with a short-lived signature we issue
 * (the VPS never handles image bytes), then register the result here. Small module in one file.
 */

const MAX_BYTES = 15 * 1024 * 1024;
const FORMATS = ["jpg", "jpeg", "png", "webp", "avif"] as const;
const FOLDER = "yolmo";

export interface CloudinaryConfig {
  apiKey: string;
  apiSecret: string;
  cloudName: string;
}

export function parseCloudinaryUrl(url: string): CloudinaryConfig {
  const u = new URL(url);
  return { apiKey: decodeURIComponent(u.username), apiSecret: decodeURIComponent(u.password), cloudName: u.hostname };
}

/** Cloudinary signed-upload signature: sha1 of sorted "k=v&…" params + api_secret (Cloudinary's documented scheme). */
export function signParams(params: Record<string, string | number>, apiSecret: string): string {
  const toSign = Object.keys(params)
    .sort()
    .map((k) => `${k}=${String(params[k])}`)
    .join("&");
  return createHash("sha1")
    .update(toSign + apiSecret)
    .digest("hex");
}

const signatureSchema = z
  .object({
    uploadUrl: z.string(),
    apiKey: z.string(),
    timestamp: z.number().int(),
    folder: z.string(),
    signature: z.string(),
    maxBytes: z.number().int(),
    allowedFormats: z.array(z.string()),
  })
  .meta({ id: "UploadSignature" });

const registerBody = z
  .object({
    publicId: z
      .string()
      .min(3)
      .max(255)
      .regex(/^yolmo\//, "Upload into the yolmo folder"),
    url: z.url().regex(/^https:\/\/res\.cloudinary\.com\//, "Must be a Cloudinary https URL"),
    alt: localizedSchema,
    width: z.number().int().min(1).max(20_000),
    height: z.number().int().min(1).max(20_000),
    bytes: z.number().int().min(1).max(MAX_BYTES, "Photos must be 15 MB or smaller."),
    format: z.enum(FORMATS),
  })
  .meta({ id: "RegisterMedia" });

const mediaSchema = z
  .object({
    id: z.string(),
    publicId: z.string(),
    url: z.string(),
    alt: localizedSchema,
    width: z.number().int(),
    height: z.number().int(),
    bytes: z.number().int().nullable(),
    format: z.string().nullable(),
    createdAt: z.date(),
    usedBy: z.number().int(),
  })
  .meta({ id: "Media" });

const repo = {
  page: (db: Db, q: PageQuery) =>
    db.media.findMany({
      ...pageArgs(q),
      include: { _count: { select: { roomTypes: true, experiences: true, postCovers: true } } },
    }),
  find: (db: Db, id: string) =>
    db.media.findUnique({
      where: { id },
      include: { _count: { select: { roomTypes: true, experiences: true, postCovers: true } } },
    }),
  create: (db: Db, data: Prisma.MediaCreateInput) => db.media.create({ data }),
  updateAlt: (db: Db, id: string, alt: Prisma.InputJsonValue) => db.media.update({ where: { id }, data: { alt } }),
  remove: (db: Db, id: string) => db.media.delete({ where: { id } }),
};

type Row = Media & { _count?: { roomTypes: number; experiences: number; postCovers: number } };
const toDto = (m: Row) => ({
  id: m.id,
  publicId: m.publicId,
  url: m.url,
  alt: readLocalized(m.alt),
  width: m.width,
  height: m.height,
  bytes: m.bytes,
  format: m.format,
  createdAt: m.createdAt,
  usedBy: m._count ? m._count.roomTypes + m._count.experiences + m._count.postCovers : 0,
});

export function mediaService(ctx: AppContext) {
  const { prisma } = ctx;
  return {
    sign() {
      if (!ctx.env.CLOUDINARY_URL) {
        throw new AppError(
          ErrorCode.SERVICE_UNAVAILABLE,
          503,
          "Photo uploads aren't set up yet (CLOUDINARY_URL is missing).",
        );
      }
      const cfg = parseCloudinaryUrl(ctx.env.CLOUDINARY_URL);
      const timestamp = Math.floor(ctx.now().getTime() / 1000);
      const params = { folder: FOLDER, timestamp };
      return {
        uploadUrl: `https://api.cloudinary.com/v1_1/${cfg.cloudName}/image/upload`,
        apiKey: cfg.apiKey,
        timestamp,
        folder: FOLDER,
        signature: signParams(params, cfg.apiSecret),
        maxBytes: MAX_BYTES,
        allowedFormats: [...FORMATS],
      };
    },
    page: async (q: PageQuery) => {
      const p = toPage(await repo.page(prisma, q), q.limit);
      return { data: p.data.map(toDto), nextCursor: p.nextCursor };
    },
    async register(actor: Actor, input: z.output<typeof registerBody>) {
      try {
        const m = await prisma.$transaction(async (tx) => {
          const row = await repo.create(tx, input);
          await audit(tx, actor, { action: "create", entity: "Media", entityId: row.id, after: row });
          return row;
        });
        return toDto(m);
      } catch (err) {
        if (isUniqueViolation(err)) throw conflict("That photo is already in the library.");
        throw err;
      }
    },
    async updateAlt(actor: Actor, id: string, alt: z.output<typeof localizedSchema>) {
      const before = await repo.find(prisma, id);
      if (!before) throw notFound("Photo");
      await prisma.$transaction(async (tx) => {
        const after = await repo.updateAlt(tx, id, alt);
        await audit(tx, actor, { action: "update", entity: "Media", entityId: id, before, after });
      });
      await invalidate(ctx, ["rooms", "experiences", "posts"]);
      const after = await repo.find(prisma, id);
      if (!after) throw notFound("Photo");
      return toDto(after);
    },
    /** Photos in use can't be deleted (avoids holes on live pages). */
    async remove(actor: Actor, id: string) {
      const m = await repo.find(prisma, id);
      if (!m) throw notFound("Photo");
      if (toDto(m).usedBy > 0) throw conflict("This photo is used on the website. Remove it from those pages first.");
      await prisma.$transaction(async (tx) => {
        await repo.remove(tx, id);
        await audit(tx, actor, { action: "delete", entity: "Media", entityId: id, before: m });
      });
    },
  };
}

export function mediaRoutes(ctx: AppContext): Router {
  const router = Router();
  const s = mediaService(ctx);
  const csrf = cookieNames(ctx.env.COOKIE_PREFIX).csrf;
  const A = "Admin · Media";

  adminRoute(
    router,
    csrf,
    "media:manage",
    {
      method: "post",
      path: "/admin/media/sign",
      tag: A,
      summary: "Short-lived signature for a direct browser → Cloudinary upload.",
      response: signatureSchema,
    },
    async () => Promise.resolve(s.sign()),
  );
  adminRoute(
    router,
    csrf,
    "media:manage",
    {
      method: "get",
      path: "/admin/media",
      tag: A,
      summary: "Photo library, newest first.",
      query: pageQuerySchema,
      response: pageOf(mediaSchema, "MediaPage"),
    },
    ({ query }) => s.page(query),
  );
  adminRoute(
    router,
    csrf,
    "media:manage",
    {
      method: "post",
      path: "/admin/media",
      tag: A,
      summary: "Register an uploaded photo (with alt text in both languages).",
      body: registerBody,
      response: mediaSchema,
      status: 201,
    },
    ({ actor, body }) => s.register(actor, body),
  );
  adminRoute(
    router,
    csrf,
    "media:manage",
    {
      method: "patch",
      path: "/admin/media/:id",
      tag: A,
      summary: "Edit alt text.",
      params: idParams,
      body: z.object({ alt: localizedSchema }),
      response: mediaSchema,
    },
    ({ actor, params, body }) => s.updateAlt(actor, params.id, body.alt),
  );
  adminRoute(
    router,
    csrf,
    "media:manage",
    { method: "delete", path: "/admin/media/:id", tag: A, summary: "Delete an unused photo record.", params: idParams },
    ({ actor, params }) => s.remove(actor, params.id),
  );
  return router;
}
