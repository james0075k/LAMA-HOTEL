import { generateSecret, generateURI, verifySync } from "otplib";
import type { User } from "../../generated/prisma/client";
import { audit } from "../../lib/audit";
import type { AppContext } from "../../lib/context";
import { decrypt, encrypt, randomToken, sha256 } from "../../lib/crypto";
import { AppError, ErrorCode } from "../../lib/errors";
import { permissionsOf } from "../../lib/rbac";
import { REFRESH_TTL_SECONDS, signAccessToken } from "../../lib/tokens";
import { authRepo } from "./repo";
import type { Me } from "./schema";

export interface ClientMeta {
  ip: string | null;
  userAgent: string | null;
}

export interface IssuedTokens {
  access: string;
  refresh: string;
  csrf: string;
}

const invalid = () => new AppError(ErrorCode.INVALID_CREDENTIALS, 401, "That email and password don't match.");
const sessionExpired = () =>
  new AppError(ErrorCode.UNAUTHENTICATED, 401, "Your session has ended. Please sign in again.");

export function toMe(user: Pick<User, "id" | "email" | "name" | "role" | "twoFactorEnabled">): Me {
  return {
    id: user.id,
    email: user.email,
    name: user.name,
    role: user.role,
    permissions: permissionsOf(user.role),
    twoFactorEnabled: user.twoFactorEnabled,
  };
}

export function authService(ctx: AppContext) {
  const { prisma, env, hasher } = ctx;

  function totpValid(encryptedSecret: string | null, code: string): boolean {
    if (!encryptedSecret) return false;
    const secret = decrypt(encryptedSecret, env.TOTP_ENC_KEY);
    return verifySync({ secret, token: code, epochTolerance: 30 }).valid;
  }

  async function issue(user: User, familyId: string, meta: ClientMeta): Promise<IssuedTokens> {
    const refresh = randomToken();
    const session = await authRepo.createSession(prisma, {
      userId: user.id,
      familyId,
      tokenHash: sha256(refresh),
      expiresAt: new Date(ctx.now().getTime() + REFRESH_TTL_SECONDS * 1000),
      ip: meta.ip,
      userAgent: meta.userAgent?.slice(0, 300) ?? null,
    });
    const access = await signAccessToken(
      { sub: user.id, sid: session.id, role: user.role },
      env.JWT_ACCESS_SECRET,
      ctx.now(),
    );
    return { access, refresh, csrf: randomToken(24) };
  }

  return {
    async login(input: { email: string; password: string; totp?: string | undefined }, meta: ClientMeta) {
      const user = await authRepo.findUserByEmail(prisma, input.email);
      if (!user) {
        await hasher.burn(input.password);
        throw invalid();
      }
      if (!(await hasher.verify(user.passwordHash, input.password))) throw invalid();
      if (!user.isActive) {
        throw new AppError(ErrorCode.FORBIDDEN, 403, "This account is switched off. Ask the owner to turn it back on.");
      }
      if (user.twoFactorEnabled) {
        if (!input.totp)
          throw new AppError(ErrorCode.TOTP_REQUIRED, 401, "Enter the 6-digit code from your authenticator app.");
        if (!totpValid(user.twoFactorSecret, input.totp)) {
          throw new AppError(
            ErrorCode.TOTP_INVALID,
            401,
            "That code didn't work. Codes change every 30 seconds — try the newest one.",
          );
        }
      }
      const tokens = await issue(user, randomToken(12), meta);
      await authRepo.touchLogin(prisma, user.id, ctx.now());
      await audit(
        prisma,
        { id: user.id, role: user.role, ip: meta.ip ?? undefined },
        {
          action: "login",
          entity: "User",
          entityId: user.id,
        },
      );
      return { user: toMe(user), tokens };
    },

    /**
     * Refresh rotation. A refresh token can be used once; presenting an already-rotated (or revoked) token
     * means it was stolen or replayed → revoke the whole family and force a new sign-in.
     */
    async refresh(token: string | undefined, meta: ClientMeta) {
      if (!token) throw sessionExpired();
      const now = ctx.now();
      const session = await authRepo.findSessionByHash(prisma, sha256(token));
      if (!session) throw sessionExpired();
      if (session.revokedAt || session.replacedAt) {
        await authRepo.revokeFamily(prisma, session.familyId, now);
        throw sessionExpired();
      }
      if (session.expiresAt <= now) throw sessionExpired();
      const user = await authRepo.findUserById(prisma, session.userId);
      if (!user?.isActive) throw sessionExpired();
      await authRepo.markReplaced(prisma, session.id, now);
      const tokens = await issue(user, session.familyId, meta);
      return { user: toMe(user), tokens };
    },

    async logout(token: string | undefined, sessionId: string | undefined) {
      const now = ctx.now();
      if (token) {
        const s = await authRepo.findSessionByHash(prisma, sha256(token));
        if (s) await authRepo.revokeFamily(prisma, s.familyId, now);
      }
      if (sessionId) await authRepo.revokeSession(prisma, sessionId, now);
    },

    async me(userId: string): Promise<Me> {
      const user = await authRepo.findUserById(prisma, userId);
      if (!user) throw sessionExpired();
      return toMe(user);
    },

    async totpSetup(userId: string) {
      const user = await authRepo.findUserById(prisma, userId);
      if (!user) throw sessionExpired();
      if (user.twoFactorEnabled) {
        throw new AppError(ErrorCode.CONFLICT, 409, "Two-step sign-in is already on. Turn it off first to reset it.");
      }
      const secret = generateSecret();
      await authRepo.setTotp(prisma, user.id, {
        twoFactorSecret: encrypt(secret, env.TOTP_ENC_KEY),
        twoFactorEnabled: false,
      });
      return { secret, otpauthUrl: generateURI({ issuer: "Yolmo Hotel", label: user.email, secret }) };
    },

    async totpEnable(actor: { id: string; role: string; ip?: string | undefined }, code: string) {
      const user = await authRepo.findUserById(prisma, actor.id);
      if (!user?.twoFactorSecret) {
        throw new AppError(ErrorCode.BAD_REQUEST, 400, "Start two-step setup first, then enter the code.");
      }
      if (!totpValid(user.twoFactorSecret, code)) {
        throw new AppError(
          ErrorCode.TOTP_INVALID,
          400,
          "That code didn't work. Check the time on your phone and try the newest code.",
        );
      }
      await authRepo.setTotp(prisma, user.id, { twoFactorSecret: user.twoFactorSecret, twoFactorEnabled: true });
      await audit(prisma, actor, { action: "2fa.enable", entity: "User", entityId: user.id });
    },

    async totpDisable(actor: { id: string; role: string; ip?: string | undefined }, password: string, code: string) {
      const user = await authRepo.findUserById(prisma, actor.id);
      if (!user?.twoFactorEnabled) throw new AppError(ErrorCode.BAD_REQUEST, 400, "Two-step sign-in is not on.");
      if (!(await hasher.verify(user.passwordHash, password)) || !totpValid(user.twoFactorSecret, code)) {
        throw new AppError(ErrorCode.INVALID_CREDENTIALS, 401, "Password or code is wrong.");
      }
      await authRepo.setTotp(prisma, user.id, { twoFactorSecret: null, twoFactorEnabled: false });
      await audit(prisma, actor, { action: "2fa.disable", entity: "User", entityId: user.id });
    },

    /** Changing the password signs out every other device. */
    async changePassword(
      actor: { id: string; role: string; ip?: string | undefined; sessionId: string },
      current: string,
      next: string,
    ) {
      const user = await authRepo.findUserById(prisma, actor.id);
      if (!user || !(await hasher.verify(user.passwordHash, current))) {
        throw new AppError(ErrorCode.INVALID_CREDENTIALS, 401, "Your current password is wrong.");
      }
      await authRepo.setPassword(prisma, user.id, await hasher.hash(next));
      const session = await prisma.session.findUnique({ where: { id: actor.sessionId }, select: { familyId: true } });
      await authRepo.revokeAllForUser(prisma, user.id, ctx.now(), session?.familyId);
      await audit(prisma, actor, { action: "password.change", entity: "User", entityId: user.id });
    },
  };
}
