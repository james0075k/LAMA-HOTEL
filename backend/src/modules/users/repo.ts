import type { Prisma } from "../../generated/prisma/client";
import type { Db } from "../../lib/context";

export const staffSelect = {
  id: true,
  email: true,
  name: true,
  role: true,
  isActive: true,
  twoFactorEnabled: true,
  lastLoginAt: true,
  createdAt: true,
} as const;

export const usersRepo = {
  list: (db: Db) => db.user.findMany({ select: staffSelect, orderBy: [{ isActive: "desc" }, { name: "asc" }] }),
  find: (db: Db, id: string) => db.user.findUnique({ where: { id }, select: staffSelect }),
  create: (db: Db, data: Prisma.UserCreateInput) => db.user.create({ data, select: staffSelect }),
  update: (db: Db, id: string, data: Prisma.UserUpdateInput) =>
    db.user.update({ where: { id }, data, select: staffSelect }),
  countActiveOwners: (db: Db) => db.user.count({ where: { role: "OWNER", isActive: true } }),
  revokeSessions: (db: Db, userId: string, at: Date) =>
    db.session.updateMany({ where: { userId, revokedAt: null }, data: { revokedAt: at } }),
};
