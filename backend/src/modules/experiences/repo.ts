import type { ExperienceCategory, Prisma } from "../../generated/prisma/client";
import type { Db } from "../../lib/context";
import { imageInclude } from "../media/shared";

const include = { images: imageInclude };
const order = [{ sortOrder: "asc" as const }, { slug: "asc" as const }];

export const experiencesRepo = {
  publicList: (db: Db, category?: ExperienceCategory) =>
    db.experience.findMany({ where: { isActive: true, ...(category ? { category } : {}) }, orderBy: order, include }),
  publicBySlug: (db: Db, slug: string) => db.experience.findFirst({ where: { slug, isActive: true }, include }),
  adminList: (db: Db) => db.experience.findMany({ orderBy: order, include }),
  adminById: (db: Db, id: string) => db.experience.findUnique({ where: { id }, include }),
  create: (db: Db, data: Prisma.ExperienceCreateInput) => db.experience.create({ data }),
  update: (db: Db, id: string, data: Prisma.ExperienceUpdateInput) => db.experience.update({ where: { id }, data }),
  remove: (db: Db, id: string) => db.experience.delete({ where: { id } }),
  hasBookedSlots: async (db: Db, id: string) =>
    (await db.experienceSlot.count({ where: { experienceId: id, booked: { gt: 0 } } })) > 0,
  setImages: async (db: Db, experienceId: string, mediaIds: string[]) => {
    await db.experienceImage.deleteMany({ where: { experienceId } });
    if (mediaIds.length) {
      await db.experienceImage.createMany({
        data: mediaIds.map((mediaId, sortOrder) => ({ experienceId, mediaId, sortOrder })),
      });
    }
  },
};
