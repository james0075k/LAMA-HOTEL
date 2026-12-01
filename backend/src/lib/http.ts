import type { Request, RequestHandler, Response, Router } from "express";
import { z } from "zod";
import type { Role } from "../generated/prisma/enums";
import { AppError, ErrorCode, errorBodySchema } from "./errors";
import { registry, toOpenApiPath } from "./openapi";
import { can, type Permission } from "./rbac";
import { safeEqual } from "./crypto";

/** Staff member attached to the request by middleware/auth.ts. */
export interface AuthUser {
  id: string;
  email: string;
  name: string;
  role: Role;
  sessionId: string;
}

declare module "express-serve-static-core" {
  interface Request {
    user?: AuthUser;
  }
}

type Method = "get" | "post" | "put" | "patch" | "delete";
type AnyZod = z.ZodType;
type Out<T> = T extends AnyZod ? z.output<T> : undefined;

interface Spec<P, Q, B, R> {
  method: Method;
  /** Express path relative to /v1, e.g. "/rooms/:slug" */
  path: string;
  tag: string;
  summary: string;
  params?: P;
  query?: Q;
  body?: B;
  /** Omit for 204 No Content. Responses are parsed with this schema: unknown fields never leak. */
  response?: R;
  status?: 200 | 201 | 202;
  /** Extra middleware before validation (e.g. a stricter rate limiter). */
  before?: RequestHandler[];
}

interface Input<P, Q, B> {
  params: Out<P>;
  query: Out<Q>;
  body: Out<B>;
  req: Request;
  res: Response;
}

type Handler<P, Q, B, R, U> = (input: Input<P, Q, B> & U) => Promise<R extends AnyZod ? z.input<R> : undefined>;

function issues(err: z.ZodError) {
  return err.issues.map((i) => ({ path: i.path.join("."), message: i.message }));
}

function parsePart<T extends AnyZod | undefined>(schema: T, value: unknown, where: string): Out<T> {
  if (!schema) return undefined as Out<T>;
  const r = schema.safeParse(value);
  if (!r.success) {
    throw new AppError(ErrorCode.VALIDATION_FAILED, 400, `Some ${where} fields are not valid.`, issues(r.error));
  }
  return r.data as Out<T>;
}

const errorResponses = (codes: number[]) =>
  Object.fromEntries(
    codes.map((c) => [c, { description: "Error", content: { "application/json": { schema: errorBodySchema } } }]),
  );

function register(spec: Spec<unknown, unknown, unknown, unknown>, secured: boolean) {
  const status = spec.status ?? 200;
  registry.registerPath({
    method: spec.method,
    path: toOpenApiPath(`/v1${spec.path}`),
    tags: [spec.tag],
    summary: spec.summary,
    ...(secured ? { security: [{ cookieAuth: [] }] } : {}),
    request: {
      ...(spec.params ? { params: spec.params as z.ZodObject } : {}),
      ...(spec.query ? { query: spec.query as z.ZodObject } : {}),
      ...(spec.body
        ? { body: { required: true, content: { "application/json": { schema: spec.body as AnyZod } } } }
        : {}),
    },
    responses: {
      ...(spec.response
        ? { [status]: { description: "OK", content: { "application/json": { schema: spec.response as AnyZod } } } }
        : { 204: { description: "No content" } }),
      ...errorResponses(secured ? [400, 401, 403, 404, 409] : [400, 404, 409, 429]),
    },
  });
}

function mount<P, Q, B, R>(
  router: Router,
  spec: Spec<P, Q, B, R>,
  guards: RequestHandler[],
  handler: (input: Input<P, Q, B>, req: Request) => Promise<unknown>,
) {
  router[spec.method](spec.path, ...guards, ...(spec.before ?? []), async (req: Request, res: Response) => {
    const input: Input<P, Q, B> = {
      params: parsePart(spec.params as AnyZod | undefined, req.params, "path") as Out<P>,
      query: parsePart(spec.query as AnyZod | undefined, req.query, "query") as Out<Q>,
      body: parsePart(spec.body as AnyZod | undefined, req.body ?? {}, "body") as Out<B>,
      req,
      res,
    };
    const result = await handler(input, req);
    if (!spec.response) {
      res.status(204).end();
      return;
    }
    const out = (spec.response as unknown as AnyZod).safeParse(result);
    if (!out.success) {
      // A bug, not a client error: the handler returned something that doesn't match the documented shape.
      throw new Error(`Response for ${spec.method.toUpperCase()} ${spec.path} failed validation: ${out.error.message}`);
    }
    res.status(spec.status ?? 200).json(out.data);
  });
}

/** Public endpoint (no login). */
export function publicRoute<
  P extends AnyZod | undefined,
  Q extends AnyZod | undefined,
  B extends AnyZod | undefined,
  R extends AnyZod | undefined,
>(router: Router, spec: Spec<P, Q, B, R>, handler: Handler<P, Q, B, R, object>): void {
  register(spec, false);
  mount(router, spec, [], (input) => handler(input));
}

export const requireUser: RequestHandler = (req, _res, next) => {
  if (!req.user) {
    next(new AppError(ErrorCode.UNAUTHENTICATED, 401, "Please sign in."));
    return;
  }
  next();
};

/** Double-submit CSRF: header must equal the readable CSRF cookie (cookie-auth mutations only). */
export function csrfGuard(cookieName: string): RequestHandler {
  return (req, _res, next) => {
    if (req.method === "GET" || req.method === "HEAD" || req.method === "OPTIONS") {
      next();
      return;
    }
    const cookies = req.cookies as Record<string, string | undefined>;
    const cookie = cookies[cookieName];
    const header = req.get("x-csrf-token");
    if (!cookie || !header || !safeEqual(cookie, header)) {
      next(
        new AppError(ErrorCode.CSRF_FAILED, 403, "Your session token is out of date. Reload the page and try again."),
      );
      return;
    }
    next();
  };
}

/** Staff endpoint: signed in + permission (or just signed in) + CSRF on mutations. */
export function adminRoute<
  P extends AnyZod | undefined,
  Q extends AnyZod | undefined,
  B extends AnyZod | undefined,
  R extends AnyZod | undefined,
>(
  router: Router,
  csrfCookie: string,
  permission: Permission | "authenticated",
  spec: Spec<P, Q, B, R>,
  handler: Handler<P, Q, B, R, { actor: AuthUser & { ip: string | undefined } }>,
): void {
  register(spec, true);
  const authorize: RequestHandler = (req, _res, next) => {
    if (permission !== "authenticated" && req.user && !can(req.user.role, permission)) {
      next(new AppError(ErrorCode.FORBIDDEN, 403, "Your role can't do this. Ask the owner if you need access."));
      return;
    }
    next();
  };
  mount(router, spec, [requireUser, authorize, csrfGuard(csrfCookie)], (input, req) => {
    const user = req.user;
    if (!user) throw new AppError(ErrorCode.UNAUTHENTICATED, 401, "Please sign in.");
    return handler({ ...input, actor: { ...user, ip: req.ip } });
  });
}

/* Common param/query schemas */
export const idParams = z.object({ id: z.string().min(1).max(64) });
export const slugSchema = z
  .string()
  .min(2)
  .max(80)
  .regex(/^[a-z0-9]+(?:-[a-z0-9]+)*$/, "lowercase words separated by hyphens");
export const slugParams = z.object({ slug: slugSchema });

/** Guards for hand-written (non-JSON) staff routes such as CSV exports: signed in + permission. */
export function requirePermission(permission: Permission): RequestHandler[] {
  return [
    requireUser,
    (req, _res, next) => {
      if (req.user && !can(req.user.role, permission)) {
        next(new AppError(ErrorCode.FORBIDDEN, 403, "Your role can't do this. Ask the owner if you need access."));
        return;
      }
      next();
    },
  ];
}
