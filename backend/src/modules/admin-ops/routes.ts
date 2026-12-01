import { TZDate } from "@date-fns/tz";
import { format } from "date-fns";
import { Router } from "express";
import { randomInt } from "node:crypto";
import { z } from "zod";
import { audit } from "../../lib/audit";
import type { AppContext } from "../../lib/context";
import { addDaysIso, dateOnly, HOTEL_TZ, isoDateSchema, isoOf, todayInNepal } from "../../lib/dates";
import { AppError, conflict, ErrorCode, isUniqueViolation, notFound } from "../../lib/errors";
import { adminRoute, idParams } from "../../lib/http";
import { pick } from "../../lib/i18n";
import { pageArgs, pageOf, pageQuerySchema, toPage } from "../../lib/pagination";
import { can } from "../../lib/rbac";
import { cookieNames } from "../../middleware/auth";
import { roomMeta, stayDates } from "../bookings/service";

/*
 * Smaller staff areas in one module: experience sessions, promo codes, gift vouchers, guests, dashboard + reports.
 * Every mutation writes an audit row; every list is paginated.
 */

const fail = (path: string, message: string) =>
  new AppError(ErrorCode.VALIDATION_FAILED, 400, message, [{ path, message }]);
const time = z.string().regex(/^([01]\d|2[0-3]):[0-5]\d$/, "Use 24-hour HH:MM, e.g. 10:00");

/* ── Experience sessions ── */
const slotAdminSchema = z
  .object({ id: z.string(), startsAt: z.date(), capacity: z.number().int(), booked: z.number().int() })
  .meta({ id: "AdminExperienceSlot" });
const slotsQuery = z.object({ from: isoDateSchema, days: z.coerce.number().int().min(1).max(92).default(31) });
const slotsCreateBody = z
  .object({
    dates: z.array(isoDateSchema).min(1).max(120),
    /** Nepal time. */
    times: z.array(time).min(1).max(8),
    capacity: z.number().int().min(1).max(200),
  })
  .meta({ id: "AdminSlotsCreate" });
const slotUpdateBody = z.object({ capacity: z.number().int().min(0).max(200) }).meta({ id: "AdminSlotUpdate" });

/* ── Promo codes ── */
const promoSchema = z
  .object({
    id: z.string(),
    code: z.string(),
    percentOff: z.number().int().nullable(),
    amountOffPaisa: z.number().int().nullable(),
    validFrom: z.date(),
    validTo: z.date(),
    maxUses: z.number().int().nullable(),
    used: z.number().int(),
    influencer: z.string().nullable(),
    createdAt: z.date(),
  })
  .meta({ id: "AdminPromoCode" });
const promoBody = z
  .object({
    code: z
      .string()
      .trim()
      .toUpperCase()
      .regex(/^[A-Z0-9-]{3,30}$/, "3–30 letters, numbers or hyphens, e.g. MONSOON15"),
    percentOff: z.number().int().min(1).max(100).nullable().default(null),
    amountOffPaisa: z.number().int().min(100).nullable().default(null),
    validFrom: z.coerce.date(),
    validTo: z.coerce.date(),
    maxUses: z.number().int().min(1).nullable().default(null),
    influencer: z.string().trim().max(80).nullable().default(null),
  })
  .refine((b) => (b.percentOff === null) !== (b.amountOffPaisa === null), {
    error: "Choose a percentage or a fixed amount (not both).",
    path: ["percentOff"],
  })
  .refine((b) => b.validTo > b.validFrom, { error: "The end date must be after the start date.", path: ["validTo"] })
  .meta({ id: "AdminPromoCodeInput" });
const promoUpdateBody = z
  .object({
    validTo: z.coerce.date().optional(),
    maxUses: z.number().int().min(1).nullable().optional(),
    influencer: z.string().trim().max(80).nullable().optional(),
  })
  .meta({ id: "AdminPromoCodeUpdate" });

/* ── Gift vouchers ── */
const voucherSchema = z
  .object({
    id: z.string(),
    code: z.string(),
    amountPaisa: z.number().int(),
    balancePaisa: z.number().int(),
    buyerEmail: z.string(),
    recipientName: z.string(),
    message: z.string().nullable(),
    expiresAt: z.date(),
    createdAt: z.date(),
  })
  .meta({ id: "AdminGiftVoucher" });
const voucherBody = z
  .object({
    amountPaisa: z.number().int().min(100_000).max(100_000_000),
    buyerEmail: z.email().trim().toLowerCase(),
    recipientName: z.string().trim().min(2).max(120),
    message: z.string().trim().max(500).nullable().default(null),
    expiresAt: z.coerce.date(),
  })
  .meta({ id: "AdminGiftVoucherInput" });

/* ── Guests ── */
const guestsQuery = pageQuerySchema.extend({ q: z.string().trim().max(80).optional() });
const guestRowSchema = z
  .object({
    id: z.string(),
    name: z.string(),
    email: z.string(),
    phone: z.string().nullable(),
    country: z.string().nullable(),
    marketingOptIn: z.boolean(),
    bookings: z.number().int(),
    lastStay: z.string().nullable(),
    createdAt: z.date(),
  })
  .meta({ id: "AdminGuestRow" });
const guestSchema = guestRowSchema
  .extend({
    history: z.array(
      z.object({
        id: z.string(),
        ref: z.string(),
        status: z.string(),
        checkIn: z.string(),
        checkOut: z.string(),
        totalPaisa: z.number().int(),
      }),
    ),
  })
  .meta({ id: "AdminGuest" });

/* ── Dashboard + reports ── */
const arrivalSchema = z.object({
  id: z.string(),
  ref: z.string(),
  guest: z.string(),
  rooms: z.array(z.string()),
  status: z.string(),
  balancePaisa: z.number().int(),
});
const dashboardSchema = z
  .object({
    today: z.string(),
    arrivals: z.array(arrivalSchema),
    departures: z.array(arrivalSchema),
    inHouse: z.number().int(),
    roomsTotal: z.number().int(),
    experiencesToday: z.array(
      z.object({ name: z.string(), startsAt: z.date(), booked: z.number().int(), capacity: z.number().int() }),
    ),
    needsAttention: z.number().int(),
    pendingRefunds: z.number().int(),
    newInquiries: z.number().int(),
    diningRequests: z.number().int(),
    /** Managers / owner only (null for front desk). */
    money: z
      .object({
        revenueMtdPaisa: z.number().int(),
        bookingsMtd: z.number().int(),
        occupancyNext7: z.array(z.object({ date: z.string(), occupied: z.number().int(), total: z.number().int() })),
      })
      .nullable(),
  })
  .meta({ id: "AdminDashboard" });
const reportQuery = z.object({ from: isoDateSchema, to: isoDateSchema });
const reportSchema = z
  .object({
    from: z.string(),
    to: z.string(),
    days: z.array(
      z.object({
        date: z.string(),
        occupied: z.number().int(),
        total: z.number().int(),
        roomRevenuePaisa: z.number().int(),
        paymentsPaisa: z.number().int(),
      }),
    ),
    totals: z.object({
      roomNightsSold: z.number().int(),
      roomNightsAvailable: z.number().int(),
      occupancyPct: z.number(),
      roomRevenuePaisa: z.number().int(),
      adrPaisa: z.number().int(),
      revparPaisa: z.number().int(),
      paymentsPaisa: z.number().int(),
      refundsPaisa: z.number().int(),
      bookings: z.number().int(),
    }),
    sources: z.array(z.object({ source: z.string(), bookings: z.number().int() })),
  })
  .meta({ id: "AdminReport" });

const LIVE = ["CONFIRMED", "CHECKED_IN", "CHECKED_OUT", "NO_SHOW"] as const;

function voucherCode(): string {
  const A = "23456789ABCDEFGHJKLMNPQRSTUVWXYZ";
  const part = () => Array.from({ length: 4 }, () => A.charAt(randomInt(A.length))).join("");
  return `YLMG-${part()}-${part()}`;
}

export function adminOpsRoutes(ctx: AppContext): Router {
  const router = Router();
  const { prisma } = ctx;
  const csrf = cookieNames(ctx.env.COOKIE_PREFIX).csrf;

  /* ───── Experience sessions ───── */
  const TS = "Admin · Experience sessions";
  adminRoute(
    router,
    csrf,
    "rates:manage",
    {
      method: "get",
      path: "/admin/experiences/:id/slots",
      tag: TS,
      summary: "Sessions of an experience in a date range.",
      params: idParams,
      query: slotsQuery,
      response: z.array(slotAdminSchema),
    },
    async ({ params, query }) => {
      if (!(await prisma.experience.findUnique({ where: { id: params.id }, select: { id: true } })))
        throw notFound("Experience");
      return prisma.experienceSlot.findMany({
        where: {
          experienceId: params.id,
          startsAt: {
            gte: new Date(`${query.from}T00:00:00+05:45`),
            lt: new Date(`${addDaysIso(query.from, query.days)}T00:00:00+05:45`),
          },
        },
        orderBy: { startsAt: "asc" },
        select: { id: true, startsAt: true, capacity: true, booked: true },
      });
    },
  );
  adminRoute(
    router,
    csrf,
    "rates:manage",
    {
      method: "post",
      path: "/admin/experiences/:id/slots",
      tag: TS,
      summary: "Create sessions for each date × time (Nepal time). Existing sessions are left alone.",
      params: idParams,
      body: slotsCreateBody,
      response: z.object({ created: z.number().int() }).meta({ id: "AdminSlotsCreated" }),
      status: 201,
    },
    async ({ actor, params, body }) => {
      if (!(await prisma.experience.findUnique({ where: { id: params.id }, select: { id: true } })))
        throw notFound("Experience");
      const data = body.dates.flatMap((d) =>
        body.times.map((t) => ({
          experienceId: params.id,
          startsAt: new Date(`${d}T${t}:00+05:45`),
          capacity: body.capacity,
        })),
      );
      const created = await prisma.$transaction(async (tx) => {
        const r = await tx.experienceSlot.createMany({ data, skipDuplicates: true });
        await audit(tx, actor, {
          action: "sessions created",
          entity: "Experience",
          entityId: params.id,
          after: { ...body, created: r.count },
        });
        return r.count;
      });
      return { created };
    },
  );
  adminRoute(
    router,
    csrf,
    "rates:manage",
    {
      method: "patch",
      path: "/admin/slots/:id",
      tag: TS,
      summary: "Change a session's capacity (not below places already booked).",
      params: idParams,
      body: slotUpdateBody,
      response: slotAdminSchema,
    },
    async ({ actor, params, body }) => {
      const before = await prisma.experienceSlot.findUnique({ where: { id: params.id } });
      if (!before) throw notFound("Session");
      return prisma.$transaction(async (tx) => {
        // Conditional update: a booking landing at the same moment can't push booked above the new capacity.
        const n =
          await tx.$executeRaw`UPDATE "ExperienceSlot" SET capacity = ${body.capacity} WHERE id = ${params.id} AND booked <= ${body.capacity}`;
        if (n !== 1)
          throw fail("capacity", `${String(before.booked)} places are already booked — capacity can't go below that.`);
        await audit(tx, actor, {
          action: "capacity",
          entity: "ExperienceSlot",
          entityId: params.id,
          before: { capacity: before.capacity },
          after: body,
        });
        return tx.experienceSlot.findUniqueOrThrow({
          where: { id: params.id },
          select: { id: true, startsAt: true, capacity: true, booked: true },
        });
      });
    },
  );
  adminRoute(
    router,
    csrf,
    "rates:manage",
    {
      method: "delete",
      path: "/admin/slots/:id",
      tag: TS,
      summary: "Delete a session with no bookings (set capacity to 0 to stop sales instead).",
      params: idParams,
    },
    async ({ actor, params }) => {
      await prisma.$transaction(async (tx) => {
        const n = await tx.experienceSlot.deleteMany({ where: { id: params.id, booked: 0 } });
        if (n.count !== 1) {
          if (!(await tx.experienceSlot.findUnique({ where: { id: params.id } }))) throw notFound("Session");
          throw conflict(
            "Guests are booked on this session. Set its capacity to the booked number to stop new bookings instead.",
          );
        }
        await audit(tx, actor, { action: "delete", entity: "ExperienceSlot", entityId: params.id });
      });
      return undefined;
    },
  );

  /* ───── Promo codes ───── */
  const TP = "Admin · Offers";
  adminRoute(
    router,
    csrf,
    "offers:manage",
    {
      method: "get",
      path: "/admin/promo-codes",
      tag: TP,
      summary: "Promo codes, newest first.",
      query: pageQuerySchema,
      response: pageOf(promoSchema, "AdminPromoCodePage"),
    },
    async ({ query }) => toPage(await prisma.promoCode.findMany(pageArgs(query)), query.limit),
  );
  adminRoute(
    router,
    csrf,
    "offers:manage",
    {
      method: "post",
      path: "/admin/promo-codes",
      tag: TP,
      summary: "New promo code (percentage or fixed amount off the stay).",
      body: promoBody,
      response: promoSchema,
      status: 201,
    },
    async ({ actor, body }) => {
      try {
        return await prisma.$transaction(async (tx) => {
          const row = await tx.promoCode.create({ data: body });
          await audit(tx, actor, { action: "create", entity: "PromoCode", entityId: row.id, after: row });
          return row;
        });
      } catch (err) {
        if (isUniqueViolation(err)) throw fail("code", "That code already exists.");
        throw err;
      }
    },
  );
  adminRoute(
    router,
    csrf,
    "offers:manage",
    {
      method: "patch",
      path: "/admin/promo-codes/:id",
      tag: TP,
      summary: "Extend / end a code, change its use limit. (End it now = set validTo to now.)",
      params: idParams,
      body: promoUpdateBody,
      response: promoSchema,
    },
    async ({ actor, params, body }) => {
      const before = await prisma.promoCode.findUnique({ where: { id: params.id } });
      if (!before) throw notFound("Promo code");
      if (body.validTo && body.validTo <= before.validFrom)
        throw fail("validTo", "The end date must be after the start date.");
      return prisma.$transaction(async (tx) => {
        const after = await tx.promoCode.update({ where: { id: params.id }, data: body });
        await audit(tx, actor, { action: "update", entity: "PromoCode", entityId: params.id, before, after });
        return after;
      });
    },
  );
  adminRoute(
    router,
    csrf,
    "offers:manage",
    {
      method: "delete",
      path: "/admin/promo-codes/:id",
      tag: TP,
      summary: "Delete an unused code (used codes are ended instead, to keep booking history).",
      params: idParams,
    },
    async ({ actor, params }) => {
      const row = await prisma.promoCode.findUnique({ where: { id: params.id } });
      if (!row) throw notFound("Promo code");
      if (row.used > 0 || (await prisma.booking.count({ where: { promoCodeId: row.id } })) > 0) {
        throw conflict(
          "This code has been used. End it instead (set the end date to today) so past bookings keep their history.",
        );
      }
      await prisma.$transaction(async (tx) => {
        await tx.promoCode.delete({ where: { id: params.id } });
        await audit(tx, actor, { action: "delete", entity: "PromoCode", entityId: params.id, before: row });
      });
      return undefined;
    },
  );

  /* ───── Gift vouchers ───── */
  adminRoute(
    router,
    csrf,
    "offers:manage",
    {
      method: "get",
      path: "/admin/vouchers",
      tag: TP,
      summary: "Gift vouchers, newest first.",
      query: pageQuerySchema,
      response: pageOf(voucherSchema, "AdminGiftVoucherPage"),
    },
    async ({ query }) => toPage(await prisma.giftVoucher.findMany(pageArgs(query)), query.limit),
  );
  adminRoute(
    router,
    csrf,
    "offers:manage",
    {
      method: "post",
      path: "/admin/vouchers",
      tag: TP,
      summary: "Issue a gift voucher by hand (sold at reception, a gift, a goodwill gesture).",
      body: voucherBody,
      response: voucherSchema,
      status: 201,
    },
    async ({ actor, body }) => {
      if (body.expiresAt <= ctx.now()) throw fail("expiresAt", "The expiry date must be in the future.");
      return prisma.$transaction(async (tx) => {
        let code = voucherCode();
        while (await tx.giftVoucher.findUnique({ where: { code }, select: { id: true } })) code = voucherCode();
        const row = await tx.giftVoucher.create({ data: { ...body, code, balancePaisa: body.amountPaisa } });
        await audit(tx, actor, {
          action: "issue",
          entity: "GiftVoucher",
          entityId: row.id,
          after: { code, amountPaisa: body.amountPaisa },
        });
        return row;
      });
    },
  );

  /* ───── Guests ───── */
  const TG = "Admin · Guests";
  const guestRow = (g: {
    id: string;
    name: string;
    email: string;
    phone: string | null;
    country: string | null;
    marketingOptIn: boolean;
    createdAt: Date;
    bookings: { checkIn: Date; status: string }[];
  }) => {
    const stays = g.bookings.filter((b) => (LIVE as readonly string[]).includes(b.status));
    const last =
      stays
        .map((b) => isoOf(b.checkIn))
        .sort()
        .pop() ?? null;
    return {
      id: g.id,
      name: g.name,
      email: g.email,
      phone: g.phone,
      country: g.country,
      marketingOptIn: g.marketingOptIn,
      bookings: stays.length,
      lastStay: last,
      createdAt: g.createdAt,
    };
  };
  adminRoute(
    router,
    csrf,
    "guests:read",
    {
      method: "get",
      path: "/admin/guests",
      tag: TG,
      summary: "Guests; search by name, email or phone.",
      query: guestsQuery,
      response: pageOf(guestRowSchema, "AdminGuestPage"),
    },
    async ({ query }) => {
      const contains = query.q ? { contains: query.q, mode: "insensitive" as const } : undefined;
      const rows = await prisma.guest.findMany({
        where: contains ? { OR: [{ name: contains }, { email: contains }, { phone: contains }] } : {},
        include: { bookings: { select: { checkIn: true, status: true } } },
        ...pageArgs(query),
      });
      const page = toPage(rows, query.limit);
      return { data: page.data.map(guestRow), nextCursor: page.nextCursor };
    },
  );
  adminRoute(
    router,
    csrf,
    "guests:read",
    {
      method: "get",
      path: "/admin/guests/:id",
      tag: TG,
      summary: "A guest with their booking history.",
      params: idParams,
      response: guestSchema,
    },
    async ({ params }) => {
      const g = await prisma.guest.findUnique({
        where: { id: params.id },
        include: { bookings: { orderBy: { checkIn: "desc" } } },
      });
      if (!g) throw notFound("Guest");
      return {
        ...guestRow(g),
        history: g.bookings.map((b) => ({
          id: b.id,
          ref: b.ref,
          status: b.status,
          checkIn: isoOf(b.checkIn),
          checkOut: isoOf(b.checkOut),
          totalPaisa: b.totalPaisa,
        })),
      };
    },
  );

  /* ───── Dashboard ───── */
  const TR = "Admin · Reports";

  async function occupancy(from: string, days: number) {
    const dates = Array.from({ length: days }, (_, i) => addDaysIso(from, i));
    const total = await prisma.room.count({ where: { status: "ACTIVE" } });
    const rows = await prisma.roomNight.groupBy({
      by: ["date"],
      where: {
        date: { gte: dateOnly(from), lte: dateOnly(dates[dates.length - 1] ?? from) },
        holdExpiresAt: null,
        booking: { status: { in: [...LIVE] } },
      },
      _count: { _all: true },
    });
    const byDate = new Map(rows.map((r) => [isoOf(r.date), r._count._all]));
    return dates.map((date) => ({ date, occupied: byDate.get(date) ?? 0, total }));
  }

  adminRoute(
    router,
    csrf,
    "reports:today",
    {
      method: "get",
      path: "/admin/dashboard",
      tag: TR,
      summary:
        "Today at a glance (arrivals, departures, in-house, what needs action). Money figures for managers only.",
      response: dashboardSchema,
    },
    async ({ actor }) => {
      const now = ctx.now();
      const today = todayInNepal(now);
      const todayDate = dateOnly(today);
      const bookingInclude = {
        guest: { select: { name: true } },
        payments: { select: { status: true, amountPaisa: true } },
        nights: { select: { room: { select: { number: true } } } },
      } as const;
      const [
        arriving,
        departing,
        inHouse,
        roomsTotal,
        slots,
        needsAttention,
        pendingRefunds,
        newInquiries,
        diningRequests,
      ] = await Promise.all([
        prisma.booking.findMany({
          where: {
            checkIn: todayDate,
            status: { in: ["CONFIRMED", "CHECKED_IN", "NEEDS_ATTENTION"] },
            items: { some: { kind: "ROOM" } },
          },
          include: bookingInclude,
          orderBy: { ref: "asc" },
        }),
        prisma.booking.findMany({
          where: {
            checkOut: todayDate,
            status: { in: ["CHECKED_IN", "CHECKED_OUT", "CONFIRMED"] },
            items: { some: { kind: "ROOM" } },
          },
          include: bookingInclude,
          orderBy: { ref: "asc" },
        }),
        prisma.booking.count({ where: { status: "CHECKED_IN" } }),
        prisma.room.count({ where: { status: "ACTIVE" } }),
        prisma.experienceSlot.findMany({
          where: {
            startsAt: {
              gte: new Date(`${today}T00:00:00+05:45`),
              lt: new Date(`${addDaysIso(today, 1)}T00:00:00+05:45`),
            },
            booked: { gt: 0 },
          },
          include: { experience: { select: { name: true } } },
          orderBy: { startsAt: "asc" },
        }),
        prisma.booking.count({ where: { status: "NEEDS_ATTENTION" } }),
        prisma.payment.count({ where: { status: "PENDING", amountPaisa: { lt: 0 } } }),
        prisma.eventInquiry.count({ where: { status: "NEW" } }),
        prisma.diningReservation.count({ where: { status: "REQUESTED", date: { gte: todayDate } } }),
      ]);
      const row = (b: (typeof arriving)[number]) => {
        const paid = b.payments.filter((p) => p.status === "PAID").reduce((s, p) => s + p.amountPaisa, 0);
        return {
          id: b.id,
          ref: b.ref,
          guest: b.guest?.name ?? "—",
          rooms: [...new Set(b.nights.map((n) => n.room.number))].sort(),
          status: b.status,
          balancePaisa: Math.max(b.totalPaisa - paid, 0),
        };
      };
      let money = null;
      if (can(actor.role, "reports:read")) {
        const monthStart = new Date(`${today.slice(0, 8)}01T00:00:00+05:45`);
        const [payments, bookingsMtd, next7] = await Promise.all([
          prisma.payment.aggregate({
            where: { status: { in: ["PAID", "REFUNDED"] }, updatedAt: { gte: monthStart } },
            _sum: { amountPaisa: true },
          }),
          prisma.booking.count({ where: { createdAt: { gte: monthStart }, status: { in: [...LIVE] } } }),
          occupancy(today, 7),
        ]);
        money = { revenueMtdPaisa: payments._sum.amountPaisa ?? 0, bookingsMtd, occupancyNext7: next7 };
      }
      return {
        today,
        arrivals: arriving.map(row),
        departures: departing.map(row),
        inHouse,
        roomsTotal,
        experiencesToday: slots.map((s) => ({
          name: pick(s.experience.name, "en"),
          startsAt: s.startsAt,
          booked: s.booked,
          capacity: s.capacity,
        })),
        needsAttention,
        pendingRefunds,
        newInquiries,
        diningRequests,
        money,
      };
    },
  );

  adminRoute(
    router,
    csrf,
    "reports:read",
    {
      method: "get",
      path: "/admin/reports",
      tag: TR,
      summary:
        "Occupancy, room revenue (excl. tax), ADR, RevPAR, payments and booking sources for a date range (≤ 366 days).",
      query: reportQuery,
      response: reportSchema,
    },
    async ({ query }) => {
      if (query.to < query.from) throw fail("to", "The end date must be on or after the start date.");
      const days = stayDates(query.from, addDaysIso(query.to, 1)).length;
      if (days > 366) throw fail("to", "Reports cover up to one year at a time.");
      const occ = await occupancy(query.from, days);
      // Room revenue per night from what each booking was sold at (pre-tax nightly price × rooms).
      const bookings = await prisma.booking.findMany({
        where: {
          status: { in: [...LIVE] },
          checkIn: { lte: dateOnly(query.to) },
          checkOut: { gt: dateOnly(query.from) },
          items: { some: { kind: "ROOM" } },
        },
        include: { items: { where: { kind: "ROOM" } } },
      });
      const revenue = new Map<string, number>();
      for (const b of bookings) {
        const item = b.items[0];
        if (!item) continue;
        const meta = roomMeta(item.meta);
        stayDates(isoOf(b.checkIn), isoOf(b.checkOut)).forEach((d, i) => {
          if (d < query.from || d > query.to) return;
          revenue.set(d, (revenue.get(d) ?? 0) + (meta.nightly[i] ?? 0) * item.qty);
        });
      }
      const start = new Date(`${query.from}T00:00:00+05:45`);
      const end = new Date(`${addDaysIso(query.to, 1)}T00:00:00+05:45`);
      const payments = await prisma.payment.findMany({
        where: { status: { in: ["PAID", "REFUNDED"] }, updatedAt: { gte: start, lt: end } },
        select: { amountPaisa: true, updatedAt: true },
      });
      const paidByDay = new Map<string, number>();
      for (const p of payments) {
        const d = format(new TZDate(p.updatedAt, HOTEL_TZ), "yyyy-MM-dd");
        paidByDay.set(d, (paidByDay.get(d) ?? 0) + p.amountPaisa);
      }
      const sources = await prisma.booking.groupBy({
        by: ["source"],
        where: { status: { in: [...LIVE] }, createdAt: { gte: start, lt: end } },
        _count: { _all: true },
      });
      const sold = occ.reduce((s, d) => s + d.occupied, 0);
      const available = occ.reduce((s, d) => s + d.total, 0);
      const roomRevenue = [...revenue.values()].reduce((a, b) => a + b, 0);
      return {
        from: query.from,
        to: query.to,
        days: occ.map((d) => ({
          ...d,
          roomRevenuePaisa: revenue.get(d.date) ?? 0,
          paymentsPaisa: paidByDay.get(d.date) ?? 0,
        })),
        totals: {
          roomNightsSold: sold,
          roomNightsAvailable: available,
          occupancyPct: available ? Math.round((sold / available) * 1000) / 10 : 0,
          roomRevenuePaisa: roomRevenue,
          adrPaisa: sold ? Math.round(roomRevenue / sold) : 0,
          revparPaisa: available ? Math.round(roomRevenue / available) : 0,
          paymentsPaisa: payments.filter((p) => p.amountPaisa > 0).reduce((s, p) => s + p.amountPaisa, 0),
          refundsPaisa: -payments.filter((p) => p.amountPaisa < 0).reduce((s, p) => s + p.amountPaisa, 0),
          bookings: sources.reduce((s, r) => s + r._count._all, 0),
        },
        sources: sources
          .map((r) => ({ source: r.source, bookings: r._count._all }))
          .sort((a, b) => b.bookings - a.bookings),
      };
    },
  );

  return router;
}
