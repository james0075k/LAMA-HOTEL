import type { RequestHandler } from "express";
import type { AppContext } from "../lib/context";
import { verifyAccessToken } from "../lib/tokens";

export const cookieNames = (prefix: string) => ({
  access: `${prefix}_at`,
  refresh: `${prefix}_rt`,
  csrf: `${prefix}_csrf`,
});

/**
 * Reads the access-token cookie and, if valid, attaches the staff member to req.user.
 * Never rejects on its own — adminRoute() decides. The user row is re-checked so a disabled
 * account or a changed role takes effect immediately, not after the 15-minute token lifetime.
 */
export function authenticate(ctx: AppContext): RequestHandler {
  const names = cookieNames(ctx.env.COOKIE_PREFIX);
  return async (req, _res, next) => {
    const cookies = req.cookies as Record<string, string | undefined>;
    const token = cookies[names.access];
    if (!token) {
      next();
      return;
    }
    const claims = await verifyAccessToken(token, ctx.env.JWT_ACCESS_SECRET, ctx.now());
    if (!claims) {
      next();
      return;
    }
    const user = await ctx.prisma.user.findUnique({
      where: { id: claims.sub },
      select: { id: true, email: true, name: true, role: true, isActive: true },
    });
    const session = await ctx.prisma.session.findUnique({
      where: { id: claims.sid },
      select: { revokedAt: true },
    });
    if (user?.isActive && session && !session.revokedAt) {
      req.user = { id: user.id, email: user.email, name: user.name, role: user.role, sessionId: claims.sid };
    }
    next();
  };
}
