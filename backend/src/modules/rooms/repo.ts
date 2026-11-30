import type { Prisma } from "../../generated/prisma/client";
import type { Db } from "../../lib/context";
import { imageInclude } from "../media/shared";

const adminInclude = {
  images: imageInclude,
  rooms: { orderBy: { number: "asc" as const }, select: { id: true, number: true, status: true, notes: true } },
};

export const roomsRepo = {
  publicList: (db: Db) =>
    db.roomType.findMany({
      where: { isActive: true },
      orderBy: [{ sortOrder: "asc" }, { slug: "asc" }],
      include: { images: imageInclude },
    }),
  publicBySlug: (db: Db, slug: string) =>
    db.roomType.findFirst({ where: { slug, isActive: true }, include: { images: imageInclude } }),
  adminList: (db: Db) =>
    db.roomType.findMany({ orderBy: [{ sortOrder: "asc" }, { slug: "asc" }], include: adminInclude }),
  adminById: (db: Db, id: string) => db.roomType.findUnique({ where: { id }, include: adminInclude }),
  create: (db: Db, data: Prisma.RoomTypeCreateInput) => db.roomType.create({ data }),
  update: (db: Db, id: string, data: Prisma.RoomTypeUpdateInput) => db.roomType.update({ where: { id }, data }),
  remove: (db: Db, id: string) => db.roomType.delete({ where: { id } }),
  countRooms: (db: Db, roomTypeId: string) => db.room.count({ where: { roomTypeId } }),
  setImages: async (db: Db, roomTypeId: string, mediaIds: string[]) => {
    await db.roomTypeImage.deleteMany({ where: { roomTypeId } });
    if (mediaIds.length) {
      await db.roomTypeImage.createMany({
        data: mediaIds.map((mediaId, sortOrder) => ({ roomTypeId, mediaId, sortOrder })),
      });
    }
  },
  createRoom: (db: Db, data: Prisma.RoomUncheckedCreateInput) => db.room.create({ data }),
  updateRoom: (db: Db, id: string, data: Prisma.RoomUncheckedUpdateInput) => db.room.update({ where: { id }, data }),
  findRoom: (db: Db, id: string) => db.room.findUnique({ where: { id } }),
  roomTypeExists: async (db: Db, id: string) => (await db.roomType.count({ where: { id } })) > 0,
};
