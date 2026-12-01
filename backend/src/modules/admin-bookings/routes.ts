import { Router } from "express";
import { z } from "zod";
import type { AppContext } from "../../lib/context";
import { AppError, ErrorCode } from "../../lib/errors";
import { adminRoute, idParams, requirePermission } from "../../lib/http";
import { registry } from "../../lib/openapi";
import { can } from "../../lib/rbac";
import { pageOf } from "../../lib/pagination";
import { cookieNames } from "../../middleware/auth";
import {
  adminBookingQuery,
  adminBookingRowSchema,
  adminBookingSchema,
  calendarQuery,
  calendarSchema,
  notesBody,
  paymentBody,
  quoteQuery,
  quoteSchema,
  refundUpdateBody,
  statusBody,
  walkInBody,
} from "./schema";
import { adminBookingsService } from "./service";

export function adminBookingsRoutes(ctx: AppContext): Router {
  const router = Router();
  const s = adminBookingsService(ctx);
  const csrf = cookieNames(ctx.env.COOKIE_PREFIX).csrf;
  const T = "Admin · Bookings";

  // CSV first: "/admin/bookings/export.csv" must not be captured by "/admin/bookings/:id".
  router.get("/admin/bookings/export.csv", ...requirePermission("bookings:manage"), async (req, res) => {
    const q = adminBookingQuery.parse(req.query);
    res.set({
      "Content-Type": "text/csv; charset=utf-8",
      "Content-Disposition": `attachment; filename="yolmo-bookings-${new Date().toISOString().slice(0, 10)}.csv"`,
      "Cache-Control": "no-store",
    });
    res.send(await s.exportCsv(q));
  });
  registry.registerPath({
    method: "get",
    path: "/v1/admin/bookings/export.csv",
    tags: [T],
    summary: "Bookings matching the filters as CSV (UTF-8 with BOM, up to 5,000 rows).",
    security: [{ cookieAuth: [] }],
    request: { query: adminBookingQuery },
    responses: { 200: { description: "CSV file", content: { "text/csv": { schema: z.string() } } } },
  });

  adminRoute(
    router,
    csrf,
    "bookings:manage",
    {
      method: "get",
      path: "/admin/bookings",
      tag: T,
      summary: "Bookings, newest first. Filter by status, stay dates, source; search ref / guest name / email / phone.",
      query: adminBookingQuery,
      response: pageOf(adminBookingRowSchema, "AdminBookingPage"),
    },
    ({ query }) => s.list(query),
  );
  adminRoute(
    router,
    csrf,
    "bookings:manage",
    {
      method: "get",
      path: "/admin/bookings/quote",
      tag: T,
      summary: "Price and free rooms for a walk-in / phone booking (closed dates don't apply to staff).",
      query: quoteQuery,
      response: quoteSchema,
    },
    ({ query }) => s.quote(query),
  );
  adminRoute(
    router,
    csrf,
    "bookings:manage",
    {
      method: "post",
      path: "/admin/bookings",
      tag: T,
      summary: "Walk-in, phone or email booking — confirmed straight away; paid now (recorded) or pay at the hotel.",
      body: walkInBody,
      response: adminBookingSchema,
      status: 201,
    },
    ({ actor, body }) => s.walkIn(actor, body),
  );
  adminRoute(
    router,
    csrf,
    "bookings:manage",
    {
      method: "get",
      path: "/admin/calendar",
      tag: T,
      summary: "Rooms × dates occupancy grid (up to 31 days).",
      query: calendarQuery,
      response: calendarSchema,
    },
    ({ query }) => s.calendar(query),
  );
  adminRoute(
    router,
    csrf,
    "bookings:manage",
    {
      method: "get",
      path: "/admin/bookings/:id",
      tag: T,
      summary: "One booking with payments, history and allowed actions.",
      params: idParams,
      response: adminBookingSchema,
    },
    ({ params }) => s.detail(params.id),
  );
  adminRoute(
    router,
    csrf,
    "bookings:manage",
    {
      method: "post",
      path: "/admin/bookings/:id/status",
      tag: T,
      summary: "Check in, check out, no-show, cancel (with refund amount) or resolve a NEEDS_ATTENTION booking.",
      params: idParams,
      body: statusBody,
      response: adminBookingSchema,
    },
    ({ actor, params, body }) => {
      // Everyone with booking access can cancel with the policy refund (what the guest would get online).
      // Choosing a different amount is a refund decision: managers and the owner only.
      if (body.action === "cancel" && body.refundPaisa !== undefined && !can(actor.role, "bookings:refund")) {
        throw new AppError(
          ErrorCode.FORBIDDEN,
          403,
          "Only a manager can choose the refund amount. Cancel with the policy refund, or ask a manager.",
        );
      }
      return s.changeStatus(actor, params.id, body);
    },
  );
  adminRoute(
    router,
    csrf,
    "bookings:manage",
    {
      method: "patch",
      path: "/admin/bookings/:id/notes",
      tag: T,
      summary: "Internal staff notes.",
      params: idParams,
      body: notesBody,
      response: adminBookingSchema,
    },
    ({ actor, params, body }) => s.setNotes(actor, params.id, body),
  );
  adminRoute(
    router,
    csrf,
    "bookings:manage",
    {
      method: "post",
      path: "/admin/bookings/:id/payments",
      tag: T,
      summary: "Record a payment taken at the hotel (cash, card terminal, wallet).",
      params: idParams,
      body: paymentBody,
      response: adminBookingSchema,
    },
    ({ actor, params, body }) => s.recordPayment(actor, params.id, body),
  );
  adminRoute(
    router,
    csrf,
    "bookings:refund",
    {
      method: "patch",
      path: "/admin/refunds/:id",
      tag: T,
      summary: "Mark a pending refund as sent (with the gateway reference) or cancel it.",
      params: idParams,
      body: refundUpdateBody,
      response: adminBookingSchema,
    },
    ({ actor, params, body }) => s.updateRefund(actor, params.id, body),
  );
  return router;
}
