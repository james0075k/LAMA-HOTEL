import { z } from "zod";

export const LOCALES = ["en", "ne"] as const;
export type Locale = (typeof LOCALES)[number];

export const localeSchema = z.enum(LOCALES).default("en");

/** Stored shape of translatable text. English is required; Nepali optional (falls back to English). */
export const localizedSchema = z
  .object({
    en: z.string().trim().min(1).max(20_000),
    ne: z.string().trim().max(20_000).optional(),
  })
  .meta({ id: "LocalizedText" });

export type Localized = z.infer<typeof localizedSchema>;

/** Rich text (Tiptap JSON documents) per locale. */
export const localizedDocSchema = z
  .object({ en: z.record(z.string(), z.unknown()), ne: z.record(z.string(), z.unknown()).optional() })
  .meta({ id: "LocalizedDoc" });

/** Parse a Json column defensively (data is validated on write, but never trust storage blindly). */
export function readLocalized(value: unknown): Localized {
  const parsed = localizedSchema.safeParse(value);
  return parsed.success ? parsed.data : { en: "" };
}

/** Pick one locale with English fallback. */
export function pick(value: unknown, locale: Locale): string {
  const l = readLocalized(value);
  return (locale === "ne" ? l.ne : undefined) ?? l.en;
}

export function pickDoc(value: unknown, locale: Locale): Record<string, unknown> {
  const parsed = localizedDocSchema.safeParse(value);
  if (!parsed.success) return { type: "doc", content: [] };
  return (locale === "ne" ? parsed.data.ne : undefined) ?? parsed.data.en;
}
