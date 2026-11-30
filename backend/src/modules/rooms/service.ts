import type { z } from "zod";
import { audit, type Actor } from "../../lib/audit";
import type { AppContext } from "../../lib/context";
import { conflict, isUniqueViolation, notFound } from "../../lib/errors";
import { pick, readLocalized, type Locale } from "../../lib/i18n";
import { invalidate, PUBLIC_TTL } from "../../lib/module";
import { assertMediaExist, toAdminImages, toPublicImages } from "../media/shared";
import { roomsRepo } from "./repo";
import type { roomBody, roomTypeBody, roomTypeUpdateBody, roomUpdateBody } from "./schema";

type PublicRow = NonNullable<Awaited<ReturnType<typeof roomsRepo.publicBySlug>>>;
type AdminRow = NonNullable<Awaited<ReturnType<typeof roomsRepo.adminById>>>;

const TAGS = ["rooms"];

function toPublic(r: PublicRow, locale: Locale) {
  return {
    slug: r.slug,
    name: pick(r.name, locale),
    summary: pick(r.summary, locale),
    description: pick(r.description, locale),
    sizeM2: r.sizeM2,
    maxAdults: r.maxAdults,
    maxChildren: r.maxChildren,
    bedType: r.bedType,
    view: r.view,
    amenities: r.amenities,
    fromPaisa: r.baseRatePaisa,
    images: toPublicImages(r.images, locale),
  };
}

function toAdmin(r: AdminRow) {
  return {
    id: r.id,
    slug: r.slug,
    name: readLocalized(r.name),
    summary: readLocalized(r.summary),
    description: readLocalized(r.description),
    sizeM2: r.sizeM2,
    maxAdults: r.maxAdults,
    maxChildren: r.maxChildren,
    bedType: r.bedType,
    view: r.view,
    amenities: r.amenities,
    baseRatePaisa: r.baseRatePaisa,
    sortOrder: r.sortOrder,
    isActive: r.isActive,
    images: toAdminImages(r.images),
    rooms: r.rooms,
    updatedAt: r.updatedAt,
  };
}

const slugTaken = () => conflict("Another room type already uses that web address (slug).");

export function roomsService(ctx: AppContext) {
  const { prisma } = ctx;

  async function adminOne(id: string) {
    const row = await roomsRepo.adminById(prisma, id);
    if (!row) throw notFound("Room type");
    return toAdmin(row);
  }

  return {
    publicList: (locale: Locale) =>
      ctx.cache.wrap(`rooms:list:${locale}`, PUBLIC_TTL, TAGS, async () => ({
        data: (await roomsRepo.publicList(prisma)).map((r) => toPublic(r, locale)),
      })),

    publicOne: (slug: string, locale: Locale) =>
      ctx.cache.wrap(`rooms:${slug}:${locale}`, PUBLIC_TTL, TAGS, async () => {
        const row = await roomsRepo.publicBySlug(prisma, slug);
        if (!row) throw notFound("Room");
        return toPublic(row, locale);
      }),

    adminList: async () => ({ data: (await roomsRepo.adminList(prisma)).map(toAdmin) }),
    adminOne,

    async create(actor: Actor, input: z.output<typeof roomTypeBody>) {
      try {
        const created = await prisma.$transaction(async (tx) => {
          const row = await roomsRepo.create(tx, input);
          await audit(tx, actor, { action: "create", entity: "RoomType", entityId: row.id, after: row });
          return row;
        });
        await invalidate(ctx, TAGS);
        return await adminOne(created.id);
      } catch (err) {
        if (isUniqueViolation(err)) throw slugTaken();
        throw err;
      }
    },

    async update(actor: Actor, id: string, input: z.output<typeof roomTypeUpdateBody>) {
      const before = await adminOne(id);
      try {
        await prisma.$transaction(async (tx) => {
          const after = await roomsRepo.update(tx, id, input);
          await audit(tx, actor, { action: "update", entity: "RoomType", entityId: id, before, after });
        });
      } catch (err) {
        if (isUniqueViolation(err)) throw slugTaken();
        throw err;
      }
      await invalidate(ctx, TAGS);
      return adminOne(id);
    },

    /** Only empty room types can be deleted; otherwise switch isActive off (keeps booking history intact). */
    async remove(actor: Actor, id: string) {
      const before = await adminOne(id);
      if ((await roomsRepo.countRooms(prisma, id)) > 0) {
        throw conflict("This room type still has rooms. Move or retire them first, or hide the type instead.");
      }
      await prisma.$transaction(async (tx) => {
        await roomsRepo.remove(tx, id);
        await audit(tx, actor, { action: "delete", entity: "RoomType", entityId: id, before });
      });
      await invalidate(ctx, TAGS);
    },

    async setImages(actor: Actor, id: string, mediaIds: string[]) {
      const before = await adminOne(id);
      await assertMediaExist(prisma, mediaIds);
      await prisma.$transaction(async (tx) => {
        await roomsRepo.setImages(tx, id, mediaIds);
        await audit(tx, actor, {
          action: "images",
          entity: "RoomType",
          entityId: id,
          before: before.images.map((i) => i.mediaId),
          after: mediaIds,
        });
      });
      await invalidate(ctx, TAGS);
      return adminOne(id);
    },

    async createRoom(actor: Actor, input: z.output<typeof roomBody>) {
      if (!(await roomsRepo.roomTypeExists(prisma, input.roomTypeId))) throw notFound("Room type");
      try {
        const room = await prisma.$transaction(async (tx) => {
          const r = await roomsRepo.createRoom(tx, { ...input, notes: input.notes ?? null });
          await audit(tx, actor, { action: "create", entity: "Room", entityId: r.id, after: r });
          return r;
        });
        await invalidate(ctx, TAGS);
        return { id: room.id, number: room.number, status: room.status, notes: room.notes };
      } catch (err) {
        if (isUniqueViolation(err)) throw conflict("A room with that number already exists.");
        throw err;
      }
    },

    async updateRoom(actor: Actor, id: string, input: z.output<typeof roomUpdateBody>) {
      const before = await roomsRepo.findRoom(prisma, id);
      if (!before) throw notFound("Room");
      if (input.roomTypeId && !(await roomsRepo.roomTypeExists(prisma, input.roomTypeId))) throw notFound("Room type");
      try {
        const room = await prisma.$transaction(async (tx) => {
          const r = await roomsRepo.updateRoom(tx, id, input);
          await audit(tx, actor, { action: "update", entity: "Room", entityId: id, before, after: r });
          return r;
        });
        await invalidate(ctx, TAGS);
        return { id: room.id, number: room.number, status: room.status, notes: room.notes };
      } catch (err) {
        if (isUniqueViolation(err)) throw conflict("A room with that number already exists.");
        throw err;
      }
    },
  };
}
