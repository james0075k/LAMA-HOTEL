import { z } from "zod";
import { patchOf } from "../../lib/patch-schema";
import { ExperienceCategory } from "../../generated/prisma/enums";
import { slugSchema } from "../../lib/http";
import { localeSchema, localizedSchema } from "../../lib/i18n";
import { adminImageSchema, publicImageSchema } from "../media/shared";

export const experienceListQuery = z.object({ locale: localeSchema, category: z.enum(ExperienceCategory).optional() });
export const experienceLocaleQuery = z.object({ locale: localeSchema });

export const experiencePublicSchema = z
  .object({
    slug: z.string(),
    name: z.string(),
    summary: z.string(),
    body: z.string(),
    durationMin: z.number().int(),
    pricePaisa: z.number().int(),
    maxGuests: z.number().int(),
    category: z.enum(ExperienceCategory),
    /** false = arranged with a local partner */
    isHotelRun: z.boolean(),
    images: z.array(publicImageSchema),
  })
  .meta({ id: "Experience" });
export const experienceListSchema = z.object({ data: z.array(experiencePublicSchema) }).meta({ id: "ExperienceList" });

export const experienceBody = z
  .object({
    slug: slugSchema,
    name: localizedSchema,
    summary: localizedSchema,
    body: localizedSchema,
    durationMin: z
      .number()
      .int()
      .min(15)
      .max(24 * 60),
    pricePaisa: z.number().int().min(0).max(100_000_000),
    maxGuests: z.number().int().min(1).max(200),
    category: z.enum(ExperienceCategory),
    isHotelRun: z.boolean(),
    isActive: z.boolean().default(true),
    sortOrder: z.number().int().min(0).max(1000).default(0),
  })
  .meta({ id: "ExperienceInput" });
export const experienceUpdateBody = patchOf(experienceBody).meta({ id: "ExperienceUpdate" });

export const experienceAdminSchema = z
  .object({
    id: z.string(),
    slug: z.string(),
    name: localizedSchema,
    summary: localizedSchema,
    body: localizedSchema,
    durationMin: z.number().int(),
    pricePaisa: z.number().int(),
    maxGuests: z.number().int(),
    category: z.enum(ExperienceCategory),
    isHotelRun: z.boolean(),
    isActive: z.boolean(),
    sortOrder: z.number().int(),
    images: z.array(adminImageSchema),
    updatedAt: z.date(),
  })
  .meta({ id: "AdminExperience" });
export const experienceAdminListSchema = z
  .object({ data: z.array(experienceAdminSchema) })
  .meta({ id: "AdminExperienceList" });
