import { TZDate } from "@date-fns/tz";
import { format } from "date-fns";
import type { z } from "zod";
import type { Prisma } from "../../generated/prisma/client";
import type { BookingStatus } from "../../generated/prisma/enums";
import { bookingToken, newBookingRef, verifyBookingToken } from "../../lib/booking-ref";
import type { AppContext, Db } from "../../lib/context";
import { addDaysIso, dateOnly, HOTEL_TZ, isoOf, todayInNepal } from "../../lib/dates";
import { AppError, ErrorCode, isUniqueViolation, notFound } from "../../lib/errors";
import { pick, type Locale } from "../../lib/i18n";
import { logger } from "../../lib/logger";
import { formatNPR } from "../../lib/money";
import type { BookingMailData } from "../../mail/templates";
import { configuredProviders, type PaymentProvider, type ProviderId, type Verification } from "../payments/providers";
import { nightlyPrices, priceStay, type PriceBreakdown, type Promo } from "../rates/pricing";
import { readSettings } from "../settings/service";
import {
  MAX_DAYS_AHEAD,
  MAX_NIGHTS,
  priceBreakdownSchema,
  type availabilityQuery,
  type BookingView,
  type checkoutBody,
  type holdBody,
  type slotsQuery,
} from "./schema";

/* ───────────────────────── Small helpers ───────────────────────── */

const fieldError = (path: string, message: string) =>
  new AppError(ErrorCode.VALIDATION_FAILED, 400, message, [{ path, message }]);

const OPEN: BookingStatus[] = ["HOLD", "PENDING_PAYMENT"];
/** Experiences can be booked until this long before they start, and cancelled for free until 24 h before. */
const EXPERIENCE_CUTOFF_MS = 2 * 60 * 60_000;
const EXPERIENCE_FREE_CANCEL_MS = 24 * 60 * 60_000;
const TX = { maxWait: 10_000, timeout: 20_000 } as const;

/** [checkIn, checkOut) as ISO dates. */
export function stayDates(checkIn: string, checkOut: string): string[] {
  const out: string[] = [];
  for (let d = checkIn; d < checkOut && out.length <= MAX_NIGHTS; d = addDaysIso(d, 1)) out.push(d);
  return out;
}

export function validateStay(checkIn: string, checkOut: string, now: Date, prefix = ""): string[] {
  const today = todayInNepal(now);
  if (checkIn < today) throw fieldError(`${prefix}checkIn`, "Check-in can't be in the past. Choose today or later.");
  if (checkIn > addDaysIso(today, MAX_DAYS_AHEAD)) {
    throw fieldError(
      `${prefix}checkIn`,
      "We take bookings up to a year ahead. For later dates, message us on WhatsApp.",
    );
  }
  if (checkOut <= checkIn) throw fieldError(`${prefix}checkOut`, "Check-out must be after check-in.");
  const dates = stayDates(checkIn, checkOut);
  if (dates.length > MAX_NIGHTS) {
    throw fieldError(
      `${prefix}checkOut`,
      `Online bookings are up to ${String(MAX_NIGHTS)} nights. For longer stays, message us.`,
    );
  }
  return dates;
}

/** Free cancellation ends `days` before check-in, at the hotel's check-in time, Nepal time (UTC+5:45, no DST). */
export function freeCancellationUntil(checkIn: string, days: number, checkInTime: string): Date {
  return new Date(`${addDaysIso(checkIn, -days)}T${checkInTime}:00+05:45`);
}

export interface RoomMeta {
  ratePlanId: string;
  ratePlanCode: string;
  roomIds: string[];
  nightly: number[];
}
interface ExperienceMeta {
  experienceId: string;
  startsAt: string;
}

export function roomMeta(meta: unknown): RoomMeta {
  const m = meta as Partial<RoomMeta> | null;
  return {
    ratePlanId: m?.ratePlanId ?? "",
    ratePlanCode: m?.ratePlanCode ?? "",
    roomIds: m?.roomIds ?? [],
    nightly: m?.nightly ?? [],
  };
}

export type BookingRow = Prisma.BookingGetPayload<{ include: { items: true; payments: true; guest: true } }>;

export async function loadBooking(db: Db, where: { ref: string } | { id: string }): Promise<BookingRow | null> {
  return db.booking.findUnique({
    where,
    include: { items: true, payments: { orderBy: { createdAt: "asc" } }, guest: true },
  });
}

/** Rooms of a type that are free on every date (confirmed nights and live holds count as taken). */
export async function freeRoomIds(db: Db, roomTypeId: string, dates: string[], now: Date): Promise<string[]> {
  const rooms = await db.room.findMany({
    where: { roomTypeId, status: "ACTIVE" },
    orderBy: { number: "asc" },
    select: { id: true },
  });
  if (rooms.length === 0) return [];
  const taken = await db.roomNight.findMany({
    where: {
      roomId: { in: rooms.map((r) => r.id) },
      date: { in: dates.map(dateOnly) },
      OR: [{ holdExpiresAt: null }, { holdExpiresAt: { gt: now } }],
    },
    select: { roomId: true },
    distinct: ["roomId"],
  });
  const busy = new Set(taken.map((t) => t.roomId));
  return rooms.map((r) => r.id).filter((id) => !busy.has(id));
}

/**
 * Claims `count` rooms for every date, inside the caller's transaction. Each room is claimed with
 * INSERT … ON CONFLICT DO NOTHING on the unique (roomId, date): a concurrent claim of the same night makes Postgres
 * wait for the other transaction, so only one of them can ever own a night. A partial claim is undone and the next
 * free room is tried. Returns the claimed room ids (fewer than `count` = sold out).
 */
export async function claimRooms(
  tx: Db,
  opts: {
    roomTypeId: string;
    dates: string[];
    count: number;
    bookingId: string;
    holdExpiresAt: Date | null;
    now: Date;
    prefer?: string[];
  },
): Promise<string[]> {
  // Expired holds still occupy their (roomId, date) rows until the worker deletes them: clear them for these dates.
  await tx.roomNight.deleteMany({
    where: {
      date: { in: opts.dates.map(dateOnly) },
      room: { roomTypeId: opts.roomTypeId },
      holdExpiresAt: { lt: opts.now },
    },
  });
  const free = await freeRoomIds(tx, opts.roomTypeId, opts.dates, opts.now);
  const preferred = (opts.prefer ?? []).filter((id) => free.includes(id));
  const candidates = [...preferred, ...free.filter((id) => !preferred.includes(id))];
  const claimed: string[] = [];
  for (const roomId of candidates) {
    if (claimed.length === opts.count) break;
    const r = await tx.roomNight.createMany({
      data: opts.dates.map((d) => ({
        roomId,
        date: dateOnly(d),
        bookingId: opts.bookingId,
        holdExpiresAt: opts.holdExpiresAt,
      })),
      skipDuplicates: true,
    });
    if (r.count === opts.dates.length) claimed.push(roomId);
    else await tx.roomNight.deleteMany({ where: { roomId, bookingId: opts.bookingId } });
  }
  return claimed;
}

/** Atomic capacity update (ARCHITECTURE §5.6): 0 rows = sold out. */
export async function claimSeats(tx: Db, slotId: string, guests: number): Promise<boolean> {
  const n =
    await tx.$executeRaw`UPDATE "ExperienceSlot" SET booked = booked + ${guests} WHERE id = ${slotId} AND booked + ${guests} <= capacity`;
  return n === 1;
}

export async function releaseInventory(tx: Db, booking: Pick<BookingRow, "id" | "items">): Promise<void> {
  await tx.roomNight.deleteMany({ where: { bookingId: booking.id } });
  for (const item of booking.items) {
    if (item.kind !== "EXPERIENCE") continue;
    await tx.$executeRaw`UPDATE "ExperienceSlot" SET booked = GREATEST(booked - ${item.qty}, 0) WHERE id = ${item.refId}`;
  }
}

class InventoryLost extends Error {}

/* ───────────────────────── Service ───────────────────────── */

export function bookingsService(
  ctx: AppContext,
  providers: Map<ProviderId, PaymentProvider> = configuredProviders(ctx.env),
) {
  const { prisma, env } = ctx;
  const site = env.FRONTEND_URL.replace(/\/$/, "");
  const token = (ref: string) => bookingToken(ref, env.JWT_REFRESH_SECRET);

  function requireToken(ref: string, t: string): void {
    if (!verifyBookingToken(ref, t, env.JWT_REFRESH_SECRET)) throw notFound("Booking");
  }

  async function findPromo(db: Db, code: string, now: Date) {
    const promo = await db.promoCode.findFirst({ where: { code: { equals: code.trim(), mode: "insensitive" } } });
    if (!promo)
      return { promo: null, message: "We don't recognise that code. Check the spelling, or book without it." };
    if (now < promo.validFrom || now > promo.validTo)
      return { promo: null, message: "That code isn't valid for bookings made today." };
    if (promo.maxUses !== null && promo.used >= promo.maxUses)
      return { promo: null, message: "That code has been fully used." };
    return {
      promo,
      message: promo.percentOff
        ? `${String(promo.percentOff)}% off your stay.`
        : `${formatNPR(promo.amountOffPaisa ?? 0)} off your stay.`,
    };
  }

  const promoOf = (p: { percentOff: number | null; amountOffPaisa: number | null } | null): Promo | null =>
    p ? { percentOff: p.percentOff, amountOffPaisa: p.amountOffPaisa } : null;

  /* ── Availability ── */

  async function availability(q: z.output<typeof availabilityQuery>) {
    const now = ctx.now();
    const dates = validateStay(q.checkIn, q.checkOut, now);
    const settings = await readSettings(prisma);
    const promoResult = q.promo ? await findPromo(prisma, q.promo, now) : null;
    const promo = promoOf(promoResult?.promo ?? null);
    const types = await prisma.roomType.findMany({
      where: { isActive: true },
      orderBy: { sortOrder: "asc" },
      include: {
        ratePlans: {
          where: { isActive: true },
          orderBy: { code: "asc" },
          include: { overrides: { where: { date: { in: dates.map(dateOnly) } } } },
        },
      },
    });
    const offers = [];
    for (const t of types) {
      const free = await freeRoomIds(prisma, t.id, dates, now);
      const fits = q.adults >= q.rooms && q.adults <= q.rooms * t.maxAdults && q.children <= q.rooms * t.maxChildren;
      offers.push({
        roomType: {
          id: t.id,
          slug: t.slug,
          name: pick(t.name, q.locale),
          maxAdults: t.maxAdults,
          maxChildren: t.maxChildren,
        },
        roomsLeft: free.length,
        fits,
        plans: t.ratePlans.map((p) => {
          const overrides = new Map(
            p.overrides.map((o) => [isoOf(o.date), { pricePaisa: o.pricePaisa, closed: o.closed }]),
          );
          const { prices, closedDates } = nightlyPrices(dates, t.baseRatePaisa, overrides);
          const unavailableReason =
            closedDates.length > 0
              ? `Not bookable on ${closedDates.join(", ")}.`
              : dates.length < p.minNights
                ? `Minimum stay is ${String(p.minNights)} nights.`
                : null;
          return {
            code: p.code,
            name: pick(p.name, q.locale),
            refundable: p.refundable,
            breakfastIncluded: p.breakfastIncluded,
            cancellationDays: p.cancellationDays,
            freeCancellationUntil: p.refundable
              ? freeCancellationUntil(q.checkIn, p.cancellationDays, settings.hotel.checkInTime).toISOString()
              : null,
            minNights: p.minNights,
            unavailableReason,
            nightlyPaisa: prices,
            price: priceStay({ nightlyPaisa: prices, rooms: q.rooms, promo, ...settings.tax }),
          };
        }),
      });
    }
    return {
      checkIn: q.checkIn,
      checkOut: q.checkOut,
      nights: dates.length,
      rooms: q.rooms,
      adults: q.adults,
      children: q.children,
      promo: q.promo
        ? { code: q.promo, valid: promoResult?.promo !== null, message: promoResult?.message ?? "" }
        : null,
      offers,
    };
  }

  /* ── Experience slots ── */

  async function slots(slug: string, q: z.output<typeof slotsQuery>) {
    const now = ctx.now();
    const exp = await prisma.experience.findFirst({ where: { slug, isActive: true } });
    if (!exp) throw notFound("Experience");
    const from = q.from ?? todayInNepal(now);
    const rows = await prisma.experienceSlot.findMany({
      where: {
        experienceId: exp.id,
        startsAt: {
          gte: new Date(Math.max(now.getTime() + EXPERIENCE_CUTOFF_MS, new Date(`${from}T00:00:00+05:45`).getTime())),
          lt: new Date(`${addDaysIso(from, q.days)}T00:00:00+05:45`),
        },
      },
      orderBy: { startsAt: "asc" },
    });
    return rows.map((s) => ({
      id: s.id,
      startsAt: s.startsAt,
      capacity: s.capacity,
      left: Math.max(s.capacity - s.booked, 0),
    }));
  }

  /* ── View ── */

  async function view(b: BookingRow, now = ctx.now()): Promise<BookingView> {
    const locale: Locale = b.locale === "ne" ? "ne" : "en";
    const roomItem = b.items.find((i) => i.kind === "ROOM");
    let stay: BookingView["stay"] = null;
    /** Deadlines for a full refund: one per part (room plan, each experience). Null entry = that part never refunds. */
    const deadlines: (Date | null)[] = [];
    const settings = await readSettings(prisma);
    if (roomItem) {
      const meta = roomMeta(roomItem.meta);
      const [type, plan] = await Promise.all([
        prisma.roomType.findUnique({ where: { id: roomItem.refId } }),
        prisma.ratePlan.findUnique({ where: { id: meta.ratePlanId } }),
      ]);
      stay = {
        roomType: { slug: type?.slug ?? "", name: type ? pick(type.name, locale) : "" },
        rooms: roomItem.qty,
        ratePlan: {
          code: plan?.code ?? meta.ratePlanCode,
          name: plan ? pick(plan.name, locale) : meta.ratePlanCode,
          refundable: plan?.refundable ?? false,
          breakfastIncluded: plan?.breakfastIncluded ?? false,
          cancellationDays: plan?.cancellationDays ?? 0,
        },
      };
      deadlines.push(
        plan?.refundable
          ? freeCancellationUntil(isoOf(b.checkIn), plan.cancellationDays, settings.hotel.checkInTime)
          : null,
      );
    }
    const expItems = b.items.filter((i) => i.kind === "EXPERIENCE");
    const slotRows = expItems.length
      ? await prisma.experienceSlot.findMany({
          where: { id: { in: expItems.map((i) => i.refId) } },
          include: { experience: true },
        })
      : [];
    const experiences = expItems.flatMap((i) => {
      const s = slotRows.find((r) => r.id === i.refId);
      if (!s) return [];
      deadlines.push(new Date(s.startsAt.getTime() - EXPERIENCE_FREE_CANCEL_MS));
      return [
        {
          slug: s.experience.slug,
          name: pick(s.experience.name, locale),
          startsAt: s.startsAt,
          guests: i.qty,
          unitPaisa: i.unitPaisa,
        },
      ];
    });
    // The whole booking is refundable until the earliest deadline; one non-refundable part makes it non-refundable.
    const freeUntil =
      deadlines.length === 0 || deadlines.includes(null)
        ? null
        : (deadlines as Date[]).reduce((a, d) => (d < a ? d : a));

    const parsed = priceBreakdownSchema.safeParse(b.breakdown);
    const price: PriceBreakdown = parsed.success
      ? parsed.data
      : priceStay({ nightlyPaisa: [], rooms: 0, serviceChargePercent: 0, vatPercent: 0 });
    const paidPaisa = b.payments
      .filter((p) => p.status === "PAID" && p.amountPaisa > 0)
      .reduce((s, p) => s + p.amountPaisa, 0);
    const refundPaisa = -b.payments
      .filter((p) => p.amountPaisa < 0 && p.status !== "CANCELLED")
      .reduce((s, p) => s + p.amountPaisa, 0);
    const start = roomItem
      ? new Date(`${isoOf(b.checkIn)}T${settings.hotel.checkInTime}:00+05:45`)
      : (experiences[0]?.startsAt ?? b.checkIn);
    const confirmed = b.status === "CONFIRMED";
    const allowed = (OPEN.includes(b.status) || confirmed) && now < start;
    const refundable = confirmed && freeUntil !== null && now < freeUntil;
    return {
      ref: b.ref,
      token: token(b.ref),
      status: b.status,
      locale: b.locale,
      holdExpiresAt: OPEN.includes(b.status) ? b.holdExpiresAt : null,
      checkIn: isoOf(b.checkIn),
      checkOut: isoOf(b.checkOut),
      nights: roomItem ? stayDates(isoOf(b.checkIn), isoOf(b.checkOut)).length : 0,
      adults: b.adults,
      children: b.children,
      stay,
      experiences,
      price,
      totalPaisa: b.totalPaisa,
      paidPaisa,
      refundPaisa,
      guest: b.guest ? { name: b.guest.name, email: b.guest.email, phone: b.guest.phone } : null,
      payments: b.payments.map((p) => ({ provider: p.provider, status: p.status, amountPaisa: p.amountPaisa })),
      cancellation: { allowed, refundable, freeUntil: freeUntil ? freeUntil.toISOString() : null },
      cancelledAt: b.cancelledAt,
    };
  }

  async function viewByRef(ref: string, t: string) {
    requireToken(ref, t);
    const b = await loadBooking(prisma, { ref });
    if (!b) throw notFound("Booking");
    return view(b);
  }

  /* ── Hold ── */

  async function uniqueRef(): Promise<string> {
    for (let i = 0; i < 10; i++) {
      const ref = newBookingRef();
      if (!(await prisma.booking.findUnique({ where: { ref }, select: { id: true } }))) return ref;
    }
    throw new Error("Could not generate a free booking reference");
  }

  async function hold(input: z.output<typeof holdBody>, key: string) {
    // A retried request (same Idempotency-Key) gets the booking the first one created.
    const existing = await prisma.booking.findUnique({
      where: { holdKey: key },
      include: { items: true, payments: { orderBy: { createdAt: "asc" } }, guest: true },
    });
    if (existing) return view(existing);

    const now = ctx.now();
    const settings = await readSettings(prisma);
    const locale: Locale = input.locale;

    // Stay
    let stay: null | {
      dates: string[];
      roomTypeId: string;
      plan: { id: string; code: string };
      nightly: number[];
      rooms: number;
      adults: number;
      children: number;
      checkIn: string;
      checkOut: string;
    } = null;
    if (input.stay) {
      const s = input.stay;
      const dates = validateStay(s.checkIn, s.checkOut, now, "stay.");
      if (s.rooms > settings.booking.maxRoomsPerBooking) {
        throw fieldError(
          "stay.rooms",
          `Online bookings are up to ${String(settings.booking.maxRoomsPerBooking)} rooms. For groups, send us an enquiry.`,
        );
      }
      const type = await prisma.roomType.findFirst({ where: { slug: s.roomType, isActive: true } });
      if (!type) throw fieldError("stay.roomType", "That room isn't available to book.");
      const plan = await prisma.ratePlan.findFirst({
        where: { roomTypeId: type.id, code: s.ratePlan, isActive: true },
        include: { overrides: { where: { date: { in: dates.map(dateOnly) } } } },
      });
      if (!plan) throw fieldError("stay.ratePlan", "That rate isn't available. Choose another rate.");
      if (s.adults < s.rooms || s.adults > s.rooms * type.maxAdults || s.children > s.rooms * type.maxChildren) {
        throw fieldError(
          "stay.rooms",
          `A ${pick(type.name, "en")} sleeps up to ${String(type.maxAdults)} adults and ${String(type.maxChildren)} children. Add a room or change the guests.`,
        );
      }
      if (dates.length < plan.minNights)
        throw fieldError("stay.checkOut", `This rate needs at least ${String(plan.minNights)} nights.`);
      const overrides = new Map(
        plan.overrides.map((o) => [isoOf(o.date), { pricePaisa: o.pricePaisa, closed: o.closed }]),
      );
      const { prices, closedDates } = nightlyPrices(dates, type.baseRatePaisa, overrides);
      if (closedDates.length > 0)
        throw fieldError("stay.checkIn", `We're not taking bookings for ${closedDates.join(", ")}. Try other dates.`);
      stay = {
        dates,
        roomTypeId: type.id,
        plan: { id: plan.id, code: plan.code },
        nightly: prices,
        rooms: s.rooms,
        adults: s.adults,
        children: s.children,
        checkIn: s.checkIn,
        checkOut: s.checkOut,
      };
    }

    // Experiences
    const slotRows = input.experiences.length
      ? await prisma.experienceSlot.findMany({
          where: { id: { in: input.experiences.map((e) => e.slotId) } },
          include: { experience: true },
        })
      : [];
    const exps = input.experiences.map((e, i) => {
      const slot = slotRows.find((s) => s.id === e.slotId);
      if (!slot?.experience.isActive)
        throw fieldError(`experiences.${String(i)}.slotId`, "That session isn't available. Pick another time.");
      if (slot.startsAt.getTime() < now.getTime() + EXPERIENCE_CUTOFF_MS) {
        throw fieldError(
          `experiences.${String(i)}.slotId`,
          "That session starts too soon to book online. Pick a later time or message us.",
        );
      }
      if (e.guests > slot.experience.maxGuests) {
        throw fieldError(
          `experiences.${String(i)}.guests`,
          `Up to ${String(slot.experience.maxGuests)} guests per booking for this experience.`,
        );
      }
      return { slot, guests: e.guests };
    });

    // Promo (counted when the booking is paid, not now)
    let promoRow: { id: string; percentOff: number | null; amountOffPaisa: number | null } | null = null;
    if (input.promo) {
      const r = await findPromo(prisma, input.promo, now);
      if (!r.promo)
        throw new AppError(ErrorCode.PROMO_INVALID, 400, r.message, [{ path: "promo", message: r.message }]);
      if (!stay)
        throw new AppError(ErrorCode.PROMO_INVALID, 400, "Promo codes apply to room stays.", [
          { path: "promo", message: "Promo codes apply to room stays." },
        ]);
      promoRow = r.promo;
    }

    const price = priceStay({
      nightlyPaisa: stay?.nightly ?? [],
      rooms: stay?.rooms ?? 0,
      promo: promoOf(promoRow),
      addOns: exps.map((e) => ({
        label: pick(e.slot.experience.name, locale),
        unitPaisa: e.slot.experience.pricePaisa,
        qty: e.guests,
      })),
      ...settings.tax,
    });

    const holdExpiresAt = new Date(now.getTime() + settings.booking.holdMinutes * 60_000);
    const earliest = exps.map((e) => e.slot.startsAt).sort((a, b) => a.getTime() - b.getTime())[0];
    const ref = await uniqueRef();

    let bookingId: string;
    try {
      bookingId = await prisma.$transaction(async (tx) => {
        const booking = await tx.booking.create({
          data: {
            ref,
            status: "HOLD",
            checkIn: dateOnly(stay?.checkIn ?? todayInNepal(earliest ?? now)),
            checkOut: dateOnly(stay?.checkOut ?? todayInNepal(earliest ?? now)),
            adults: stay?.adults ?? Math.max(...exps.map((e) => e.guests)),
            children: stay?.children ?? 0,
            totalPaisa: price.totalPaisa,
            taxPaisa: price.serviceChargePaisa + price.vatPaisa,
            discountPaisa: price.discountPaisa,
            promoCodeId: promoRow?.id ?? null,
            locale,
            breakdown: price as unknown as Prisma.InputJsonValue,
            holdExpiresAt,
            holdKey: key,
            // App clock, not the DB clock: reports and tests use one notion of "now".
            createdAt: now,
          },
        });
        if (stay) {
          const roomIds = await claimRooms(tx, {
            roomTypeId: stay.roomTypeId,
            dates: stay.dates,
            count: stay.rooms,
            bookingId: booking.id,
            holdExpiresAt,
            now,
          });
          if (roomIds.length < stay.rooms) {
            throw new AppError(
              ErrorCode.ROOM_UNAVAILABLE,
              409,
              stay.rooms === 1
                ? "Someone has just booked the last room of this type for these dates. Try other dates or another room."
                : `Only ${String(roomIds.length)} of these rooms are free for these dates. Book fewer rooms or try other dates.`,
            );
          }
          await tx.bookingItem.create({
            data: {
              bookingId: booking.id,
              kind: "ROOM",
              refId: stay.roomTypeId,
              qty: stay.rooms,
              unitPaisa: stay.nightly.reduce((a, b) => a + b, 0),
              meta: {
                ratePlanId: stay.plan.id,
                ratePlanCode: stay.plan.code,
                roomIds,
                nightly: stay.nightly,
              } satisfies RoomMeta,
            },
          });
        }
        for (const [i, e] of exps.entries()) {
          if (!(await claimSeats(tx, e.slot.id, e.guests))) {
            const left = Math.max(e.slot.capacity - e.slot.booked, 0);
            throw new AppError(
              ErrorCode.SLOT_FULL,
              409,
              left > 0
                ? `Only ${String(left)} places left in that session. Book fewer guests or pick another time.`
                : "That session is now full. Pick another time.",
              [{ path: `experiences.${String(i)}.slotId`, message: "Full" }],
            );
          }
          await tx.bookingItem.create({
            data: {
              bookingId: booking.id,
              kind: "EXPERIENCE",
              refId: e.slot.id,
              qty: e.guests,
              unitPaisa: e.slot.experience.pricePaisa,
              meta: {
                experienceId: e.slot.experienceId,
                startsAt: e.slot.startsAt.toISOString(),
              } satisfies ExperienceMeta,
            },
          });
        }
        return booking.id;
      }, TX);
    } catch (err) {
      // The same Idempotency-Key raced in twice: the winner's booking is the answer.
      if (isUniqueViolation(err)) {
        const winner = await prisma.booking.findUnique({ where: { holdKey: key }, select: { id: true } });
        const b = winner ? await loadBooking(prisma, { id: winner.id }) : null;
        if (b) return view(b);
      }
      throw err;
    }
    const b = await loadBooking(prisma, { id: bookingId });
    if (!b) throw new Error("Booking vanished after creation");
    return view(b);
  }

  /* ── Checkout ── */

  async function checkout(ref: string, input: z.output<typeof checkoutBody>, key: string) {
    requireToken(ref, input.token);
    const now = ctx.now();
    const b = await loadBooking(prisma, { ref });
    if (!b) throw notFound("Booking");

    // Same click twice: hand back the same payment page.
    const again = b.payments.find((p) => p.idempotencyKey === key);
    if (again) {
      const stored = (again.raw as { redirect?: unknown } | null)?.redirect;
      if (stored)
        return stored as
          { kind: "redirect"; url: string } | { kind: "form"; action: string; fields: Record<string, string> };
      throw new AppError(ErrorCode.CONFLICT, 409, "Your payment is still being prepared. Wait a moment and try again.");
    }
    if (b.status === "CONFIRMED") return { kind: "confirmed" as const };
    if (!OPEN.includes(b.status) || !b.holdExpiresAt || b.holdExpiresAt <= now) {
      throw new AppError(
        ErrorCode.HOLD_EXPIRED,
        409,
        "Your hold on this booking has ended, so the room was released. Search again — it may still be free.",
      );
    }
    const provider = providers.get(input.provider);
    if (!provider) throw fieldError("provider", "That payment method isn't available. Choose another one.");

    const settings = await readSettings(prisma);
    const email = input.guest.email;
    const guest =
      (await prisma.guest.findFirst({ where: { email }, orderBy: { createdAt: "desc" } })) ??
      (await prisma.guest.create({
        data: { email, name: input.guest.name, phone: input.guest.phone, country: input.guest.country ?? null },
      }));
    await prisma.guest.update({
      where: { id: guest.id },
      data: {
        name: input.guest.name,
        phone: input.guest.phone,
        ...(input.guest.country ? { country: input.guest.country } : {}),
        ...(input.marketingOptIn ? { marketingOptIn: true } : {}),
      },
    });

    // Give the guest time at the gateway: the hold restarts from now.
    const holdExpiresAt = new Date(now.getTime() + settings.booking.holdMinutes * 60_000);

    if (b.totalPaisa === 0) {
      await prisma.booking.update({ where: { id: b.id }, data: { guestId: guest.id, notes: input.notes ?? null } });
      await confirm(b.id, null);
      return { kind: "confirmed" as const };
    }

    let paymentId: string;
    try {
      paymentId = await prisma.$transaction(async (tx) => {
        const moved = await tx.booking.updateMany({
          where: { id: b.id, status: { in: OPEN } },
          data: { status: "PENDING_PAYMENT", guestId: guest.id, notes: input.notes ?? null, holdExpiresAt },
        });
        if (moved.count !== 1)
          throw new AppError(ErrorCode.HOLD_EXPIRED, 409, "Your hold on this booking has ended. Search again.");
        await tx.roomNight.updateMany({
          where: { bookingId: b.id, holdExpiresAt: { not: null } },
          data: { holdExpiresAt },
        });
        await tx.payment.updateMany({ where: { bookingId: b.id, status: "PENDING" }, data: { status: "CANCELLED" } });
        const p = await tx.payment.create({
          data: {
            bookingId: b.id,
            provider: input.provider,
            amountPaisa: b.totalPaisa,
            status: "PENDING",
            idempotencyKey: key,
          },
        });
        return p.id;
      }, TX);
    } catch (err) {
      if (isUniqueViolation(err))
        throw new AppError(
          ErrorCode.CONFLICT,
          409,
          "Your payment is already being prepared. Wait a moment and try again.",
        );
      throw err;
    }

    try {
      const r = await provider.initiate({
        paymentId,
        bookingRef: b.ref,
        amountPaisa: b.totalPaisa,
        customer: { name: input.guest.name, email, phone: input.guest.phone },
      });
      await prisma.payment.update({
        where: { id: paymentId },
        data: { providerRef: r.providerRef, raw: { initiate: r.raw, redirect: r.redirect } as Prisma.InputJsonValue },
      });
      return r.redirect;
    } catch (err) {
      await prisma.payment.update({ where: { id: paymentId }, data: { status: "FAILED" } });
      throw err;
    }
  }

  /* ── Payment confirmation (idempotent) ── */

  /**
   * Marks the payment PAID and the booking CONFIRMED in one transaction. Safe to call any number of times.
   * If the hold had already expired, the same nights/seats are re-claimed; if that's impossible the money is kept on
   * record and the booking goes to NEEDS_ATTENTION for staff (yolmo-booking-engine).
   */
  async function confirm(bookingId: string, paid: { paymentId: string; providerRef: string; raw: unknown } | null) {
    const now = ctx.now();
    // An object, not a let: TypeScript doesn't follow assignments made inside the transaction callback.
    const result: { outcome: "confirmed" | "already" | "duplicate" | "attention" } = { outcome: "confirmed" };
    const markPaid = async (tx: Db) => {
      if (!paid) return true;
      const r = await tx.payment.updateMany({
        where: { id: paid.paymentId, status: { not: "PAID" } },
        data: { status: "PAID", providerRef: paid.providerRef, raw: { verify: paid.raw } as Prisma.InputJsonValue },
      });
      return r.count === 1;
    };
    try {
      await prisma.$transaction(async (tx) => {
        if (!(await markPaid(tx))) {
          result.outcome = "already";
          return;
        }
        const b = await loadBooking(tx, { id: bookingId });
        if (!b) throw new Error(`Booking ${bookingId} missing`);
        if (b.status === "CONFIRMED" || b.status === "CHECKED_IN" || b.status === "CHECKED_OUT") {
          result.outcome = "duplicate"; // a second payment for an already-paid booking: staff refund it
          return;
        }
        if (b.status === "NEEDS_ATTENTION") {
          result.outcome = "attention";
          return;
        }
        const roomItem = b.items.find((i) => i.kind === "ROOM");
        if (roomItem) {
          const meta = roomMeta(roomItem.meta);
          const dates = stayDates(isoOf(b.checkIn), isoOf(b.checkOut));
          const held = await tx.roomNight.count({ where: { bookingId: b.id } });
          if (held === dates.length * roomItem.qty) {
            await tx.roomNight.updateMany({ where: { bookingId: b.id }, data: { holdExpiresAt: null } });
          } else {
            await tx.roomNight.deleteMany({ where: { bookingId: b.id } });
            const roomIds = await claimRooms(tx, {
              roomTypeId: roomItem.refId,
              dates,
              count: roomItem.qty,
              bookingId: b.id,
              holdExpiresAt: null,
              now,
              prefer: meta.roomIds,
            });
            if (roomIds.length < roomItem.qty) throw new InventoryLost();
            await tx.bookingItem.update({ where: { id: roomItem.id }, data: { meta: { ...meta, roomIds } } });
          }
        }
        if (!OPEN.includes(b.status)) {
          // Seats were released when the hold expired / was cancelled: take them again.
          for (const item of b.items.filter((i) => i.kind === "EXPERIENCE")) {
            if (!(await claimSeats(tx, item.refId, item.qty))) throw new InventoryLost();
          }
        }
        await tx.booking.update({
          where: { id: b.id },
          data: { status: "CONFIRMED", holdExpiresAt: null, cancelledAt: null },
        });
        if (b.promoCodeId) {
          await tx.$executeRaw`UPDATE "PromoCode" SET used = used + 1 WHERE id = ${b.promoCodeId}`;
        }
      }, TX);
    } catch (err) {
      if (!(err instanceof InventoryLost)) throw err;
      result.outcome = "attention";
      await prisma.$transaction(async (tx) => {
        await markPaid(tx);
        await tx.booking.update({ where: { id: bookingId }, data: { status: "NEEDS_ATTENTION", holdExpiresAt: null } });
      }, TX);
    }
    if (result.outcome === "already") return;
    const b = await loadBooking(prisma, { id: bookingId });
    if (b) await notify(b, result.outcome);
  }

  async function mailData(b: BookingRow): Promise<BookingMailData> {
    const v = await view(b);
    const locale = v.locale === "ne" ? "ne" : "en";
    return {
      ref: v.ref,
      guestName: v.guest?.name ?? "",
      checkIn: v.checkIn,
      checkOut: v.checkOut,
      nights: v.nights,
      room: v.stay
        ? `${v.stay.roomType.name}${v.stay.rooms > 1 ? ` × ${String(v.stay.rooms)}` : ""} · ${v.stay.ratePlan.name}`
        : null,
      experiences: v.experiences.map((e) => ({
        name: e.name,
        when: format(new TZDate(e.startsAt, HOTEL_TZ), "EEE d MMM yyyy, HH:mm"),
        guests: e.guests,
      })),
      total: formatNPR(v.totalPaisa),
      refund: v.refundPaisa > 0 ? formatNPR(v.refundPaisa) : null,
      freeCancellationUntil: v.cancellation.freeUntil,
      manageUrl: `${site}${locale === "ne" ? "/ne" : ""}/my-booking/${v.ref}?token=${v.token}`,
      adminUrl: `${site}/admin/bookings?ref=${v.ref}`,
    };
  }

  async function notify(b: BookingRow, outcome: "confirmed" | "duplicate" | "attention" | "cancelled") {
    const data = await mailData(b);
    const locale: Locale = b.locale === "ne" ? "ne" : "en";
    // Walk-in / phone guests may have no email.
    if (outcome === "confirmed" && b.guest?.email)
      await ctx.mail.enqueue({ template: "bookingConfirmed", to: b.guest.email, locale, data });
    if (outcome === "cancelled" && b.guest?.email)
      await ctx.mail.enqueue({ template: "bookingCancelled", to: b.guest.email, locale, data });
    if (env.STAFF_NOTIFY_EMAIL) {
      const reason =
        outcome === "confirmed"
          ? "new"
          : outcome === "cancelled"
            ? "cancelled"
            : outcome === "duplicate"
              ? "duplicate-payment"
              : "needs-attention";
      await ctx.mail.enqueue({
        template: "bookingAlert",
        to: env.STAFF_NOTIFY_EMAIL,
        locale: "en",
        data: { ...data, reason },
      });
    }
    if (outcome === "attention" || outcome === "duplicate") {
      logger.warn({ ref: b.ref, outcome }, "booking needs staff attention");
    }
  }

  /* ── Gateway return ── */

  /** Returns where to send the browser. */
  async function handleReturn(
    providerId: ProviderId,
    find: { paymentId?: string; providerRef?: string; esewaData?: string },
    query: Record<string, string>,
  ) {
    const provider = providers.get(providerId);
    let paymentId = find.paymentId;
    if (!paymentId && find.esewaData) {
      try {
        const d = JSON.parse(Buffer.from(find.esewaData, "base64").toString("utf8")) as { transaction_uuid?: unknown };
        if (typeof d.transaction_uuid === "string") paymentId = d.transaction_uuid;
      } catch {
        /* unreadable → not found below */
      }
    }
    const payment = paymentId
      ? await prisma.payment.findUnique({ where: { id: paymentId }, include: { booking: true } })
      : find.providerRef
        ? await prisma.payment.findFirst({
            where: { providerRef: find.providerRef, provider: providerId },
            include: { booking: true },
          })
        : null;
    if (payment?.provider !== providerId || !provider) return `${site}/book?payment=unknown`;
    const b = payment.booking;
    const base = `${site}${b.locale === "ne" ? "/ne" : ""}/book/confirmation?ref=${b.ref}&token=${token(b.ref)}`;
    if (payment.status === "PAID") return `${base}&result=paid`;

    let v: Verification;
    try {
      v = await provider.verify(
        { id: payment.id, providerRef: payment.providerRef, amountPaisa: payment.amountPaisa },
        query,
      );
    } catch (err) {
      logger.warn({ err, paymentId: payment.id }, "payment verification unavailable");
      return `${base}&result=pending`;
    }
    if (v.status === "paid") {
      await confirm(b.id, { paymentId: payment.id, providerRef: v.providerRef, raw: v.raw });
      return `${base}&result=paid`;
    }
    if (v.status === "pending") return `${base}&result=pending`;
    await prisma.payment.updateMany({
      where: { id: payment.id, status: "PENDING" },
      data: {
        status: "FAILED",
        raw: { ...(payment.raw as object | null), verify: v.raw, reason: v.reason } as Prisma.InputJsonValue,
      },
    });
    logger.info({ paymentId: payment.id, reason: v.reason }, "payment not completed");
    return `${base}&result=failed`;
  }

  /** "Check again" for a pending payment (the guest or the confirmation page polling). */
  async function recheck(ref: string, t: string) {
    requireToken(ref, t);
    const b = await loadBooking(prisma, { ref });
    if (!b) throw notFound("Booking");
    const pending = [...b.payments].reverse().find((p) => p.status === "PENDING" && p.amountPaisa > 0);
    const provider = pending ? providers.get(pending.provider as ProviderId) : undefined;
    if (pending && provider) {
      try {
        const v = await provider.verify(
          { id: pending.id, providerRef: pending.providerRef, amountPaisa: pending.amountPaisa },
          {},
        );
        if (v.status === "paid") await confirm(b.id, { paymentId: pending.id, providerRef: v.providerRef, raw: v.raw });
      } catch (err) {
        logger.warn({ err, ref }, "recheck: gateway unavailable");
      }
    }
    const fresh = await loadBooking(prisma, { ref });
    if (!fresh) throw notFound("Booking");
    return view(fresh);
  }

  /* ── Expiry worker ── */

  async function expireHolds(): Promise<number> {
    const now = ctx.now();
    const due = await prisma.booking.findMany({
      where: { status: { in: OPEN }, holdExpiresAt: { lt: now } },
      select: { id: true },
      take: 200,
    });
    let expired = 0;
    for (const { id } of due) {
      await prisma.$transaction(async (tx) => {
        const moved = await tx.booking.updateMany({
          where: { id, status: { in: OPEN }, holdExpiresAt: { lt: now } },
          data: { status: "EXPIRED" },
        });
        if (moved.count !== 1) return; // paid or cancelled meanwhile
        const b = await loadBooking(tx, { id });
        if (b) await releaseInventory(tx, b);
        expired++;
      }, TX);
    }
    // Orphaned hold rows (booking already moved on): free them too.
    await prisma.roomNight.deleteMany({ where: { holdExpiresAt: { lt: now } } });
    return expired;
  }

  /* ── Cancellation ── */

  async function cancel(ref: string, t: string) {
    requireToken(ref, t);
    const b = await loadBooking(prisma, { ref });
    if (!b) throw notFound("Booking");
    const v = await view(b);
    if (!v.cancellation.allowed) {
      throw new AppError(
        ErrorCode.NOT_CANCELLABLE,
        409,
        "This booking can't be cancelled online any more. Message us on WhatsApp and we'll help.",
      );
    }
    const wasOpen = OPEN.includes(b.status);
    const refundPaisa = v.cancellation.refundable ? v.paidPaisa : 0;
    const paidWith = b.payments.find((p) => p.status === "PAID" && p.amountPaisa > 0);
    await prisma.$transaction(async (tx) => {
      const moved = await tx.booking.updateMany({
        where: { id: b.id, status: wasOpen ? { in: OPEN } : "CONFIRMED" },
        data: { status: "CANCELLED", cancelledAt: ctx.now(), holdExpiresAt: null },
      });
      if (moved.count !== 1)
        throw new AppError(ErrorCode.CONFLICT, 409, "This booking changed a moment ago. Reload the page.");
      await releaseInventory(tx, b);
      await tx.payment.updateMany({
        where: { bookingId: b.id, status: "PENDING", amountPaisa: { gt: 0 } },
        data: { status: "CANCELLED" },
      });
      if (refundPaisa > 0 && paidWith) {
        // Recorded for staff to send back through the gateway (admin, Phase 6).
        await tx.payment.create({
          data: {
            bookingId: b.id,
            provider: paidWith.provider,
            amountPaisa: -refundPaisa,
            status: "PENDING",
            idempotencyKey: `refund:${b.id}`,
          },
        });
      }
    }, TX);
    const after = await loadBooking(prisma, { ref });
    if (!after) throw notFound("Booking");
    if (!wasOpen) await notify(after, "cancelled");
    return view(after);
  }

  async function validatePromo(code: string) {
    const r = await findPromo(prisma, code, ctx.now());
    return {
      valid: r.promo !== null,
      code: r.promo?.code ?? code,
      percentOff: r.promo?.percentOff ?? null,
      amountOffPaisa: r.promo?.amountOffPaisa ?? null,
      message: r.message,
    };
  }

  return {
    availability,
    slots,
    hold,
    checkout,
    handleReturn,
    recheck,
    viewByRef,
    cancel,
    expireHolds,
    validatePromo,
    providers: () => [...providers.keys()],
    /** Guest email only (staff actions: the staff member already knows). */
    async guestMail(bookingId: string, kind: "bookingConfirmed" | "bookingCancelled") {
      const b = await loadBooking(prisma, { id: bookingId });
      if (!b?.guest?.email) return;
      await ctx.mail.enqueue({
        template: kind,
        to: b.guest.email,
        locale: b.locale === "ne" ? "ne" : "en",
        data: await mailData(b),
      });
    },
  };
}

export type BookingsService = ReturnType<typeof bookingsService>;
