import { z } from "zod";
import { patchOf } from "../../lib/patch-schema";
import { RoomStatus } from "../../generated/prisma/enums";
import { slugSchema } from "../../lib/http";
import { localeSchema, localizedSchema } from "../../lib/i18n";
import { adminImageSchema, publicImageSchema } from "../media/shared";

const amenityKey = z.string().regex(/^[a-zA-Z]{2,40}$/, "Use an amenity key such as wifi or mountainView");

export const localeQuery = z.object({ locale: localeSchema });

export const roomTypePublicSchema = z
  .object({
    slug: z.string(),
    name: z.string(),
    summary: z.string(),
    description: z.string(),
    sizeM2: z.number().int(),
    maxAdults: z.number().int(),
    maxChildren: z.number().int(),
    bedType: z.string(),
    view: z.string(),
    amenities: z.array(z.string()),
    /** Lowest nightly price before taxes, in paisa. Live prices come from /availability (Phase 5). */
    fromPaisa: z.number().int(),
    images: z.array(publicImageSchema),
  })
  .meta({ id: "RoomType" });

export const roomTypeListSchema = z.object({ data: z.array(roomTypePublicSchema) }).meta({ id: "RoomTypeList" });

export const roomTypeBody = z
  .object({
    slug: slugSchema,
    name: localizedSchema,
    summary: localizedSchema,
    description: localizedSchema,
    sizeM2: z.number().int().min(5).max(500),
    maxAdults: z.number().int().min(1).max(10),
    maxChildren: z.number().int().min(0).max(10),
    bedType: z.string().trim().min(2).max(60),
    view: z.string().trim().min(2).max(60),
    amenities: z.array(amenityKey).max(40).default([]),
    baseRatePaisa: z.number().int().min(0).max(100_000_000),
    sortOrder: z.number().int().min(0).max(1000).default(0),
    isActive: z.boolean().default(true),
  })
  .meta({ id: "RoomTypeInput" });

export const roomTypeUpdateBody = patchOf(roomTypeBody).meta({ id: "RoomTypeUpdate" });

export const roomSchema = z
  .object({ id: z.string(), number: z.string(), status: z.enum(RoomStatus), notes: z.string().nullable() })
  .meta({ id: "Room" });

export const roomTypeAdminSchema = z
  .object({
    id: z.string(),
    slug: z.string(),
    name: localizedSchema,
    summary: localizedSchema,
    description: localizedSchema,
    sizeM2: z.number().int(),
    maxAdults: z.number().int(),
    maxChildren: z.number().int(),
    bedType: z.string(),
    view: z.string(),
    amenities: z.array(z.string()),
    baseRatePaisa: z.number().int(),
    sortOrder: z.number().int(),
    isActive: z.boolean(),
    images: z.array(adminImageSchema),
    rooms: z.array(roomSchema),
    updatedAt: z.date(),
  })
  .meta({ id: "AdminRoomType" });

export const roomTypeAdminListSchema = z
  .object({ data: z.array(roomTypeAdminSchema) })
  .meta({ id: "AdminRoomTypeList" });

export const roomBody = z
  .object({
    number: z.string().trim().min(1).max(10),
    roomTypeId: z.string().min(1).max(64),
    status: z.enum(RoomStatus).default("ACTIVE"),
    notes: z.string().max(500).nullable().optional(),
  })
  .meta({ id: "RoomInput" });
export const roomUpdateBody = patchOf(roomBody).meta({ id: "RoomUpdate" });
