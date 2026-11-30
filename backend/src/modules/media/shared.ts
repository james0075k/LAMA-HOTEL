import { z } from "zod";
import type { Db } from "../../lib/context";
import { conflict, notFound } from "../../lib/errors";
import { localizedSchema, pick, readLocalized, type Locale } from "../../lib/i18n";

/** Image as the public site needs it (alt already in the visitor's language). */
export const publicImageSchema = z
  .object({ url: z.string(), alt: z.string(), width: z.number().int(), height: z.number().int() })
  .meta({ id: "Image" });

/** Image as admin edits it. */
export const adminImageSchema = z
  .object({
    mediaId: z.string(),
    url: z.string(),
    alt: localizedSchema,
    width: z.number().int(),
    height: z.number().int(),
    sortOrder: z.number().int(),
  })
  .meta({ id: "AdminImage" });

export const setImagesBody = z
  .object({ mediaIds: z.array(z.string().min(1).max(64)).max(30) })
  .refine((b) => new Set(b.mediaIds).size === b.mediaIds.length, "Each photo can appear once.")
  .meta({ id: "SetImages" });

interface MediaRow {
  id: string;
  url: string;
  alt: unknown;
  width: number;
  height: number;
}
interface Linked {
  sortOrder: number;
  media: MediaRow;
}

export const imageInclude = {
  orderBy: { sortOrder: "asc" as const },
  include: { media: { select: { id: true, url: true, alt: true, width: true, height: true } } },
};

export const toPublicImages = (rows: Linked[], locale: Locale) =>
  rows.map((r) => ({ url: r.media.url, alt: pick(r.media.alt, locale), width: r.media.width, height: r.media.height }));

export const toAdminImages = (rows: Linked[]) =>
  rows.map((r) => ({
    mediaId: r.media.id,
    url: r.media.url,
    alt: readLocalized(r.media.alt),
    width: r.media.width,
    height: r.media.height,
    sortOrder: r.sortOrder,
  }));

/** All media ids must exist (clear error instead of a foreign-key failure). */
export async function assertMediaExist(db: Db, ids: string[]): Promise<void> {
  if (ids.length === 0) return;
  const found = await db.media.count({ where: { id: { in: ids } } });
  if (found !== ids.length) throw notFound("One or more photos");
}

export function assertNoDuplicates(ids: string[]): void {
  if (new Set(ids).size !== ids.length) throw conflict("Each photo can appear once.");
}
