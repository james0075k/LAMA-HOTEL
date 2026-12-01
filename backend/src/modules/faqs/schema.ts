import { z } from "zod";
import { patchOf } from "../../lib/patch-schema";
import { localeSchema, localizedSchema } from "../../lib/i18n";

const category = z.string().regex(/^[a-z][a-z-]{1,30}$/, "lowercase words, e.g. stay, dining, getting-here");

export const faqQuery = z.object({ locale: localeSchema, category: category.optional() });

export const faqPublicSchema = z
  .object({ id: z.string(), question: z.string(), answer: z.string(), category: z.string() })
  .meta({ id: "Faq" });
export const faqListSchema = z.object({ data: z.array(faqPublicSchema) }).meta({ id: "FaqList" });

export const faqBody = z
  .object({
    question: localizedSchema,
    answer: localizedSchema,
    category,
    sortOrder: z.number().int().min(0).max(1000).default(0),
    published: z.boolean().default(true),
  })
  .meta({ id: "FaqInput" });
export const faqUpdateBody = patchOf(faqBody).meta({ id: "FaqUpdate" });

export const faqAdminSchema = z
  .object({
    id: z.string(),
    question: localizedSchema,
    answer: localizedSchema,
    category: z.string(),
    sortOrder: z.number().int(),
    published: z.boolean(),
    updatedAt: z.date(),
  })
  .meta({ id: "AdminFaq" });
export const faqAdminListSchema = z.object({ data: z.array(faqAdminSchema) }).meta({ id: "AdminFaqList" });
