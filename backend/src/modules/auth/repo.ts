import type { Db } from "../../lib/context";

export const authRepo = {
  findUserByEmail: (db: Db, email: string) => db.user.findUnique({ where: { email } }),
  findUserById: (db: Db, id: string) => db.user.findUnique({ where: { id } }),
  touchLogin: (db: Db, id: string, at: Date) => db.user.update({ where: { id }, data: { lastLoginAt: at } }),
  setTotp: (db: Db, id: string, data: { twoFactorSecret: string | null; twoFactorEnabled: boolean }) =>
    db.user.update({ where: { id }, data }),
  setPassword: (db: Db, id: string, passwordHash: string) => db.user.update({ where: { id }, data: { passwordHash } }),

  createSession: (
    db: Db,
    data: {
      userId: string;
      familyId: string;
      tokenHash: string;
      expiresAt: Date;
      ip: string | null;
      userAgent: string | null;
    },
  ) => db.session.create({ data }),
  findSessionByHash: (db: Db, tokenHash: string) => db.session.findUnique({ where: { tokenHash } }),
  markReplaced: (db: Db, id: string, at: Date) => db.session.update({ where: { id }, data: { replacedAt: at } }),
  revokeSession: (db: Db, id: string, at: Date) =>
    db.session.updateMany({ where: { id, revokedAt: null }, data: { revokedAt: at } }),
  revokeFamily: (db: Db, familyId: string, at: Date) =>
    db.session.updateMany({ where: { familyId, revokedAt: null }, data: { revokedAt: at } }),
  revokeAllForUser: (db: Db, userId: string, at: Date, exceptFamilyId?: string) =>
    db.session.updateMany({
      where: { userId, revokedAt: null, ...(exceptFamilyId ? { NOT: { familyId: exceptFamilyId } } : {}) },
      data: { revokedAt: at },
    }),
};
