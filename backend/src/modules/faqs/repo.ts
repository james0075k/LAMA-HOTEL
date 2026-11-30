import type { Prisma } from "../../generated/prisma/client";
import type { Db } from "../../lib/context";

const order = [{ category: "asc" as const }, { sortOrder: "asc" as const }, { createdAt: "asc" as const }];

export const faqsRepo = {
  published: (db: Db, category?: string) =>
    db.faq.findMany({ where: { published: true, ...(category ? { category } : {}) }, orderBy: order }),
  all: (db: Db) => db.faq.findMany({ orderBy: order }),
  find: (db: Db, id: string) => db.faq.findUnique({ where: { id } }),
  create: (db: Db, data: Prisma.FaqCreateInput) => db.faq.create({ data }),
  update: (db: Db, id: string, data: Prisma.FaqUpdateInput) => db.faq.update({ where: { id }, data }),
  remove: (db: Db, id: string) => db.faq.delete({ where: { id } }),
};
