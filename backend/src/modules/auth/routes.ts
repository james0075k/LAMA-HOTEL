import { Router, type CookieOptions, type Request, type Response } from "express";
import { rateLimit } from "express-rate-limit";
import type { AppContext } from "../../lib/context";
import { ErrorCode, errorBody, requestIdOf } from "../../lib/errors";
import { adminRoute, csrfGuard, publicRoute } from "../../lib/http";
import { ACCESS_TTL_SECONDS, REFRESH_TTL_SECONDS } from "../../lib/tokens";
import { cookieNames } from "../../middleware/auth";
import {
  changePasswordBody,
  loginBody,
  meSchema,
  sessionResponse,
  totpDisableBody,
  totpEnableBody,
  totpSetupResponse,
} from "./schema";
import { authService, type ClientMeta, type IssuedTokens } from "./service";

const TAG = "Auth";

export function authRoutes(ctx: AppContext): Router {
  const router = Router();
  const service = authService(ctx);
  const names = cookieNames(ctx.env.COOKIE_PREFIX);
  const secure = ctx.env.NODE_ENV === "production";
  const base: CookieOptions = {
    secure,
    sameSite: "lax",
    ...(ctx.env.COOKIE_DOMAIN ? { domain: ctx.env.COOKIE_DOMAIN } : {}),
  };

  const meta = (req: Request): ClientMeta => ({ ip: req.ip ?? null, userAgent: req.get("user-agent") ?? null });
  const refreshCookie = (req: Request) => (req.cookies as Record<string, string | undefined>)[names.refresh];

  function setSession(res: Response, t: IssuedTokens) {
    res.cookie(names.access, t.access, { ...base, httpOnly: true, path: "/", maxAge: ACCESS_TTL_SECONDS * 1000 });
    res.cookie(names.refresh, t.refresh, {
      ...base,
      httpOnly: true,
      path: "/v1/auth",
      maxAge: REFRESH_TTL_SECONDS * 1000,
    });
    // Readable by the admin JS so it can echo it in X-CSRF-Token (double-submit).
    res.cookie(names.csrf, t.csrf, { ...base, httpOnly: false, path: "/", maxAge: REFRESH_TTL_SECONDS * 1000 });
  }
  function clearSession(res: Response) {
    res.clearCookie(names.access, { ...base, path: "/" });
    res.clearCookie(names.refresh, { ...base, path: "/v1/auth" });
    res.clearCookie(names.csrf, { ...base, path: "/" });
  }

  /** 5 failed sign-ins per IP per 15 minutes (successful ones don't count). */
  const loginLimiter = rateLimit({
    windowMs: 15 * 60_000,
    limit: ctx.env.LOGIN_RATE_LIMIT,
    skipSuccessfulRequests: true,
    standardHeaders: "draft-8",
    legacyHeaders: false,
    ...(ctx.rateLimitStore ? { store: ctx.rateLimitStore("rl:login:"), passOnStoreError: true } : {}),
    handler: (req, res) => {
      res
        .status(429)
        .json(
          errorBody(
            ErrorCode.RATE_LIMITED,
            "Too many sign-in attempts. Wait 15 minutes and try again.",
            requestIdOf(req),
          ),
        );
    },
  });

  publicRoute(
    router,
    {
      method: "post",
      path: "/auth/login",
      tag: TAG,
      summary: "Staff sign-in. Sets httpOnly session cookies + a CSRF cookie.",
      body: loginBody,
      response: sessionResponse,
      before: [loginLimiter],
    },
    async ({ body, req, res }) => {
      const { user, tokens } = await service.login(body, meta(req));
      setSession(res, tokens);
      return { user };
    },
  );

  publicRoute(
    router,
    {
      method: "post",
      path: "/auth/refresh",
      tag: TAG,
      summary: "Rotate the refresh token (single use). Re-use of an old token signs out every device in that family.",
      response: sessionResponse,
      before: [csrfGuard(names.csrf)],
    },
    async ({ req, res }) => {
      try {
        const { user, tokens } = await service.refresh(refreshCookie(req), meta(req));
        setSession(res, tokens);
        return { user };
      } catch (err) {
        clearSession(res);
        throw err;
      }
    },
  );

  publicRoute(
    router,
    {
      method: "post",
      path: "/auth/logout",
      tag: TAG,
      summary: "Sign out this device.",
      before: [csrfGuard(names.csrf)],
    },
    async ({ req, res }) => {
      await service.logout(refreshCookie(req), req.user?.sessionId);
      clearSession(res);
    },
  );

  adminRoute(
    router,
    names.csrf,
    "authenticated",
    {
      method: "get",
      path: "/auth/me",
      tag: TAG,
      summary: "The signed-in staff member and their permissions.",
      response: meSchema,
    },
    ({ actor }) => service.me(actor.id),
  );

  adminRoute(
    router,
    names.csrf,
    "authenticated",
    {
      method: "post",
      path: "/auth/2fa/setup",
      tag: TAG,
      summary: "Start two-step sign-in: returns an otpauth URI for the authenticator app.",
      response: totpSetupResponse,
    },
    ({ actor }) => service.totpSetup(actor.id),
  );

  adminRoute(
    router,
    names.csrf,
    "authenticated",
    {
      method: "post",
      path: "/auth/2fa/enable",
      tag: TAG,
      summary: "Confirm a code to switch two-step sign-in on.",
      body: totpEnableBody,
    },
    ({ actor, body }) => service.totpEnable(actor, body.code),
  );

  adminRoute(
    router,
    names.csrf,
    "authenticated",
    {
      method: "post",
      path: "/auth/2fa/disable",
      tag: TAG,
      summary: "Switch two-step sign-in off (password + code).",
      body: totpDisableBody,
    },
    ({ actor, body }) => service.totpDisable(actor, body.password, body.code),
  );

  adminRoute(
    router,
    names.csrf,
    "authenticated",
    {
      method: "post",
      path: "/auth/password",
      tag: TAG,
      summary: "Change password; signs out other devices.",
      body: changePasswordBody,
    },
    ({ actor, body }) => service.changePassword(actor, body.currentPassword, body.newPassword),
  );

  return router;
}
