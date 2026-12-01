import { Router, type Request, type Response } from "express";
import { rateLimit } from "express-rate-limit";
import { z } from "zod";
import type { AppContext } from "../../lib/context";
import { AppError, ErrorCode, errorBody, requestIdOf } from "../../lib/errors";
import { publicRoute, slugParams } from "../../lib/http";
import { formLimiter } from "../../lib/module";
import { registry } from "../../lib/openapi";
import type { PaymentProvider, ProviderId } from "../payments/providers";
import {
  availabilityQuery,
  availabilitySchema,
  bookingViewSchema,
  checkoutBody,
  holdBody,
  idempotencyKeySchema,
  paymentRedirectSchema,
  promoBody,
  promoResultSchema,
  providersSchema,
  refParams,
  slotSchema,
  slotsQuery,
  tokenBody,
  tokenQuery,
} from "./schema";
import { bookingsService } from "./service";

function idempotencyKey(req: Request): string {
  const r = idempotencyKeySchema.safeParse(req.get("idempotency-key"));
  if (!r.success) {
    throw new AppError(
      ErrorCode.VALIDATION_FAILED,
      400,
      "Send an Idempotency-Key header (8–100 letters, digits, - or _).",
    );
  }
  return r.data;
}

/** Holds lock inventory: cap per IP so nobody can hold the whole hotel. */
function holdLimiter(ctx: AppContext) {
  return rateLimit({
    windowMs: 10 * 60_000,
    limit: Math.max(20, ctx.env.FORM_RATE_LIMIT_PER_HOUR),
    standardHeaders: "draft-8",
    legacyHeaders: false,
    ...(ctx.rateLimitStore ? { store: ctx.rateLimitStore("rl:hold:"), passOnStoreError: true } : {}),
    handler: (req, res) => {
      res
        .status(429)
        .json(
          errorBody(
            ErrorCode.RATE_LIMITED,
            "Too many booking attempts. Wait ten minutes, or message us on WhatsApp.",
            requestIdOf(req),
          ),
        );
    },
  });
}

export function bookingsRoutes(ctx: AppContext, providers?: Map<ProviderId, PaymentProvider>): Router {
  const router = Router();
  const s = bookingsService(ctx, providers);
  const T = "Bookings";

  publicRoute(
    router,
    {
      method: "get",
      path: "/availability",
      tag: T,
      summary:
        "Free rooms per room type for the dates, with every rate plan priced (VAT + service charge included). Never cached.",
      query: availabilityQuery,
      response: availabilitySchema,
    },
    ({ query, res }) => {
      res.set("Cache-Control", "no-store");
      return s.availability(query);
    },
  );

  publicRoute(
    router,
    {
      method: "get",
      path: "/experiences/:slug/slots",
      tag: T,
      summary: "Bookable sessions of an experience with places left (from 2 hours ahead).",
      params: slugParams,
      query: slotsQuery,
      response: z.array(slotSchema),
    },
    ({ params, query, res }) => {
      res.set("Cache-Control", "no-store");
      return s.slots(params.slug, query);
    },
  );

  publicRoute(
    router,
    {
      method: "get",
      path: "/payments/providers",
      tag: T,
      summary: "Payment methods guests can choose (only gateways with keys configured).",
      response: providersSchema,
    },
    () => Promise.resolve({ providers: s.providers() }),
  );

  publicRoute(
    router,
    {
      method: "post",
      path: "/promo/validate",
      tag: T,
      summary: "Check a promo code before booking.",
      body: promoBody,
      response: promoResultSchema,
      before: [formLimiter(ctx, "promo")],
    },
    ({ body }) => s.validatePromo(body.code),
  );

  publicRoute(
    router,
    {
      method: "post",
      path: "/bookings/hold",
      tag: T,
      summary:
        "Hold rooms and/or experience places for a few minutes (Idempotency-Key header required: retries return the same booking). 409 ROOM_UNAVAILABLE / SLOT_FULL when sold out.",
      body: holdBody,
      response: bookingViewSchema,
      status: 201,
      before: [holdLimiter(ctx)],
    },
    ({ body, req }) => s.hold(body, idempotencyKey(req)),
  );

  publicRoute(
    router,
    {
      method: "get",
      path: "/bookings/:ref",
      tag: T,
      summary: "A booking, for the guest holding its link token.",
      params: refParams,
      query: tokenQuery,
      response: bookingViewSchema,
    },
    ({ params, query, res }) => {
      res.set("Cache-Control", "no-store");
      return s.viewByRef(params.ref, query.token);
    },
  );

  publicRoute(
    router,
    {
      method: "post",
      path: "/bookings/:ref/checkout",
      tag: T,
      summary:
        "Guest details + payment method → where to send the browser (redirect or form POST). Idempotency-Key header required (double clicks return the same payment page).",
      params: refParams,
      body: checkoutBody,
      response: paymentRedirectSchema,
    },
    ({ params, body, req }) => s.checkout(params.ref, body, idempotencyKey(req)),
  );

  publicRoute(
    router,
    {
      method: "post",
      path: "/bookings/:ref/recheck",
      tag: T,
      summary: "Ask the gateway again about a pending payment (confirmation page polling).",
      params: refParams,
      body: tokenBody,
      response: bookingViewSchema,
    },
    ({ params, body }) => s.recheck(params.ref, body.token),
  );

  publicRoute(
    router,
    {
      method: "post",
      path: "/bookings/:ref/cancel",
      tag: T,
      summary:
        "Cancel per the rate plan policy (full refund before the deadline, none after). Also releases an unpaid hold.",
      params: refParams,
      body: tokenBody,
      response: bookingViewSchema,
    },
    ({ params, body }) => s.cancel(params.ref, body.token),
  );

  /* ── Gateway returns: the browser lands here, we verify server-to-server, then redirect to the site. ── */

  const q = (req: Request): Record<string, string> =>
    Object.fromEntries(Object.entries(req.query).flatMap(([k, v]) => (typeof v === "string" ? [[k, v]] : [])));
  const back = (fn: (req: Request) => Promise<string>) => async (req: Request, res: Response) => {
    res.set("Cache-Control", "no-store");
    res.redirect(303, await fn(req));
  };

  router.get(
    "/payments/khalti/return",
    back((req) => {
      const query = q(req);
      return s.handleReturn(
        "KHALTI",
        {
          ...(query.purchase_order_id ? { paymentId: query.purchase_order_id } : {}),
          ...(query.pidx ? { providerRef: query.pidx } : {}),
        },
        query,
      );
    }),
  );
  router.get(
    "/payments/esewa/return",
    back((req) => {
      const query = q(req);
      return s.handleReturn("ESEWA", query.data ? { esewaData: query.data } : {}, query);
    }),
  );
  router.get(
    "/payments/esewa/failed/:paymentId",
    back((req) => s.handleReturn("ESEWA", { paymentId: String(req.params.paymentId) }, {})),
  );
  router.get(
    "/payments/card/return/:paymentId",
    back((req) => s.handleReturn("CARD", { paymentId: String(req.params.paymentId) }, q(req))),
  );

  for (const path of [
    "/v1/payments/khalti/return",
    "/v1/payments/esewa/return",
    "/v1/payments/esewa/failed/{paymentId}",
    "/v1/payments/card/return/{paymentId}",
  ]) {
    registry.registerPath({
      method: "get",
      path,
      tags: ["Payments"],
      summary: "Gateway return URL: verifies the payment with the gateway, then redirects to /book/confirmation.",
      ...(path.includes("{paymentId}") ? { request: { params: z.object({ paymentId: z.string() }) } } : {}),
      responses: { 303: { description: "Redirect to the booking confirmation page" } },
    });
  }

  return router;
}

/** The expire-holds job body (BullMQ in the worker, an interval in single-process mode). */
export function expireHoldsJob(ctx: AppContext): () => Promise<number> {
  const s = bookingsService(ctx);
  return () => s.expireHolds();
}
