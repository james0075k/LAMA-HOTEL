import { TZDate } from "@date-fns/tz";
import { format } from "date-fns";
import type { z } from "zod";
import type { Prisma } from "../../generated/prisma/client";
import type { BookingStatus } from "../../generated/prisma/enums";
import { audit, type Actor } from "../../lib/audit";
import { bookingToken, newBookingRef } from "../../lib/booking-ref";
import type { AppContext, Db } from "../../lib/context";
import { randomToken } from "../../lib/crypto";
import { addDaysIso, dateOnly, HOTEL_TZ, isoOf, todayInNepal } from "../../lib/dates";
import { AppError, ErrorCode, notFound } from "../../lib/errors";
import { pick } from "../../lib/i18n";
import { pageArgs, toPage } from "../../lib/pagination";
import { priceBreakdownSchema } from "../bookings/schema";
import {
  bookingsService,
  claimRooms,
  claimSeats,
  freeCancellationUntil,
  freeRoomIds,
  loadBooking,
  releaseInventory,
  roomMeta,
  stayDates,
  type BookingRow,
} from "../bookings/service";
import { nightlyPrices, priceStay } from "../rates/pricing";
import { readSettings } from "../settings/service";
import type {
  adminBookingQuery,
  adminBookingSchema,
  calendarQuery,
  notesBody,
  paymentBody,
  quoteQuery,
  refundUpdateBody,
  statusBody,
  walkInBody,
} from "./schema";

type Action = z.infer<typeof adminBookingSchema>["actions"][number];
const fail = (path: string, message: string) =>
  new AppError(ErrorCode.VALIDATION_FAILED, 400, message, [{ path, message }]);
const conflict = (message: string) => new AppError(ErrorCode.CONFLICT, 409, message);
const UTF8_BOM = String.fromCharCode(0xfeff);
const TX = { maxWait: 10_000, timeout: 20_000 } as const;

const include = {
  items: true,
  payments: { orderBy: { createdAt: "asc" } },
  guest: true,
  promoCode: { select: { code: true } },
  nights: { select: { roomId: true, room: { select: { number: true } } } },
} as const satisfies Prisma.BookingInclude;
type Row = Prisma.BookingGetPayload<{ include: typeof include }>;

function paidOf(b: Pick<Row, "payments">): number {
  return b.payments.filter((p) => p.status === "PAID").reduce((s, p) => s + p.amountPaisa, 0);
}

function noteOf(raw: unknown): string | null {
  const r = raw as { note?: unknown } | null;
  return typeof r?.note === "string" ? r.note : null;
}

/** CSV cell: quoted, and neutralised against spreadsheet formula injection. */
export function csvCell(value: string | number | null | undefined): string {
  let s = value === null || value === undefined ? "" : String(value);
  if (/^[=+\-@\t\r]/.test(s)) s = `'${s}`;
  return `"${s.replace(/"/g, '""')}"`;
}

export function adminBookingsService(ctx: AppContext) {
  const { prisma, env } = ctx;
  const guestFacing = bookingsService(ctx);

  async function roomTypeNames(): Promise<Map<string, string>> {
    const types = await prisma.roomType.findMany({ select: { id: true, name: true } });
    return new Map(types.map((t) => [t.id, pick(t.name, "en")]));
  }

  function toRow(b: Row, names: Map<string, string>) {
    const roomItem = b.items.find((i) => i.kind === "ROOM");
    const paid = paidOf(b);
    const rooms = [...new Set(b.nights.map((n) => n.room.number))].sort();
    return {
      id: b.id,
      ref: b.ref,
      status: b.status,
      source: b.source,
      checkIn: isoOf(b.checkIn),
      checkOut: isoOf(b.checkOut),
      nights: roomItem ? stayDates(isoOf(b.checkIn), isoOf(b.checkOut)).length : 0,
      adults: b.adults,
      children: b.children,
      guest: b.guest ? { id: b.guest.id, name: b.guest.name, email: b.guest.email, phone: b.guest.phone } : null,
      rooms,
      roomType: roomItem ? (names.get(roomItem.refId) ?? null) : null,
      experiences: b.items.filter((i) => i.kind === "EXPERIENCE").length,
      totalPaisa: b.totalPaisa,
      paidPaisa: paid,
      balancePaisa: ["CANCELLED", "EXPIRED"].includes(b.status) ? 0 : Math.max(b.totalPaisa - paid, 0),
      createdAt: b.createdAt,
    };
  }

  function where(q: z.output<typeof adminBookingQuery>): Prisma.BookingWhereInput {
    const and: Prisma.BookingWhereInput[] = [];
    // Abandoned carts are noise for staff unless asked for explicitly.
    and.push(q.status ? { status: q.status } : { status: { notIn: ["HOLD", "EXPIRED"] } });
    if (q.from) and.push({ checkOut: { gte: dateOnly(q.from) } });
    if (q.to) and.push({ checkIn: { lte: dateOnly(q.to) } });
    if (q.source) and.push({ source: q.source });
    if (q.q) {
      const contains = { contains: q.q, mode: "insensitive" as const };
      and.push({
        OR: [
          { ref: contains },
          { guest: { name: contains } },
          { guest: { email: contains } },
          { guest: { phone: contains } },
        ],
      });
    }
    return { AND: and };
  }

  async function list(q: z.output<typeof adminBookingQuery>) {
    const [rows, names] = await Promise.all([
      prisma.booking.findMany({ where: where(q), include, ...pageArgs(q) }),
      roomTypeNames(),
    ]);
    const page = toPage(rows, q.limit);
    return { data: page.data.map((b) => toRow(b, names)), nextCursor: page.nextCursor };
  }

  async function exportCsv(q: z.output<typeof adminBookingQuery>): Promise<string> {
    const [rows, names] = await Promise.all([
      prisma.booking.findMany({ where: where(q), include, orderBy: { checkIn: "asc" }, take: 5000 }),
      roomTypeNames(),
    ]);
    const header = [
      "ref",
      "status",
      "source",
      "check_in",
      "check_out",
      "nights",
      "adults",
      "children",
      "guest",
      "email",
      "phone",
      "room_type",
      "rooms",
      "total_npr",
      "paid_npr",
      "balance_npr",
      "created_nepal_time",
    ];
    const lines = rows.map((b) => {
      const r = toRow(b, names);
      return [
        r.ref,
        r.status,
        r.source,
        r.checkIn,
        r.checkOut,
        r.nights,
        r.adults,
        r.children,
        r.guest?.name,
        r.guest?.email,
        r.guest?.phone,
        r.roomType,
        r.rooms.join(" "),
        (r.totalPaisa / 100).toFixed(2),
        (r.paidPaisa / 100).toFixed(2),
        (r.balancePaisa / 100).toFixed(2),
        format(new TZDate(r.createdAt, HOTEL_TZ), "yyyy-MM-dd HH:mm"),
      ]
        .map(csvCell)
        .join(",");
    });
    // BOM so Excel opens UTF-8 (Nepali names) correctly.
    return `${UTF8_BOM}${[header.join(","), ...lines].join("\r\n")}\r\n`;
  }

  function actionsOf(b: Row, today: string): Action[] {
    const a: Action[] = [];
    const hasStay = b.items.some((i) => i.kind === "ROOM");
    const checkIn = isoOf(b.checkIn);
    if (b.status === "CONFIRMED" && hasStay && today >= checkIn) a.push("check-in", "no-show");
    if (b.status === "CHECKED_IN") a.push("check-out");
    if (["HOLD", "PENDING_PAYMENT", "CONFIRMED", "NEEDS_ATTENTION"].includes(b.status)) a.push("cancel");
    if (b.status === "NEEDS_ATTENTION") a.push("resolve");
    if (["CONFIRMED", "CHECKED_IN", "CHECKED_OUT", "NEEDS_ATTENTION"].includes(b.status) && paidOf(b) < b.totalPaisa) {
      a.push("record-payment");
    }
    return a;
  }

  async function detail(id: string) {
    const b = await prisma.booking.findUnique({ where: { id }, include });
    if (!b) throw notFound("Booking");
    const names = await roomTypeNames();
    const roomItem = b.items.find((i) => i.kind === "ROOM");
    const plan = roomItem
      ? await prisma.ratePlan.findUnique({ where: { id: roomMeta(roomItem.meta).ratePlanId } })
      : null;
    const expItems = b.items.filter((i) => i.kind === "EXPERIENCE");
    const slots = expItems.length
      ? await prisma.experienceSlot.findMany({
          where: { id: { in: expItems.map((i) => i.refId) } },
          include: { experience: true },
        })
      : [];
    const history = await prisma.auditLog.findMany({
      where: { entity: "Booking", entityId: b.id },
      orderBy: { createdAt: "asc" },
      include: { user: { select: { name: true } } },
    });
    const price = priceBreakdownSchema.safeParse(b.breakdown);
    const locale = b.locale === "ne" ? "/ne" : "";
    return {
      ...toRow(b, names),
      locale: b.locale,
      notes: b.notes,
      staffNotes: b.staffNotes,
      holdExpiresAt: b.holdExpiresAt,
      cancelledAt: b.cancelledAt,
      ratePlan: plan ? { code: plan.code, name: pick(plan.name, "en"), refundable: plan.refundable } : null,
      experienceItems: expItems.flatMap((i) => {
        const s = slots.find((x) => x.id === i.refId);
        return s ? [{ name: pick(s.experience.name, "en"), startsAt: s.startsAt, guests: i.qty }] : [];
      }),
      price: price.success ? price.data : null,
      payments: b.payments.map((p) => ({
        id: p.id,
        provider: p.provider,
        providerRef: p.providerRef,
        amountPaisa: p.amountPaisa,
        status: p.status,
        note: noteOf(p.raw),
        createdAt: p.createdAt,
        updatedAt: p.updatedAt,
      })),
      promoCode: b.promoCode?.code ?? null,
      actions: actionsOf(b, todayInNepal(ctx.now())),
      history: [
        { action: `created (${b.source})`, by: null, at: b.createdAt },
        ...history.map((h) => ({ action: h.action, by: h.user?.name ?? null, at: h.createdAt })),
      ],
      manageUrl: `${env.FRONTEND_URL.replace(/\/$/, "")}${locale}/my-booking/${b.ref}?token=${bookingToken(b.ref, env.JWT_REFRESH_SECRET)}`,
    };
  }

  /** Policy refund if the guest cancelled right now (full before the free-cancellation deadline, else nothing). */
  async function policyRefund(b: BookingRow): Promise<number> {
    const settings = await readSettings(prisma);
    const roomItem = b.items.find((i) => i.kind === "ROOM");
    const paid = b.payments.filter((p) => p.status === "PAID").reduce((s, p) => s + p.amountPaisa, 0);
    if (!roomItem) return paid;
    const plan = await prisma.ratePlan.findUnique({ where: { id: roomMeta(roomItem.meta).ratePlanId } });
    if (!plan?.refundable) return 0;
    return ctx.now() < freeCancellationUntil(isoOf(b.checkIn), plan.cancellationDays, settings.hotel.checkInTime)
      ? paid
      : 0;
  }

  async function changeStatus(actor: Actor, id: string, input: z.output<typeof statusBody>) {
    const b = await loadBooking(prisma, { id });
    if (!b) throw notFound("Booking");
    const full = await prisma.booking.findUniqueOrThrow({ where: { id }, include });
    const today = todayInNepal(ctx.now());
    if (!actionsOf(full, today).includes(input.action)) {
      throw conflict(
        `You can't ${input.action.replace("-", " ")} a booking that is ${b.status.toLowerCase().replace("_", " ")}.`,
      );
    }
    const before = { status: b.status };
    const move = async (
      tx: Db,
      from: BookingStatus[],
      to: BookingStatus,
      extra: Prisma.BookingUpdateManyMutationInput = {},
    ) => {
      const r = await tx.booking.updateMany({ where: { id, status: { in: from } }, data: { status: to, ...extra } });
      if (r.count !== 1) throw conflict("This booking changed a moment ago. Reload and try again.");
    };
    // Object, not let: TypeScript doesn't follow assignments inside the transaction callback.
    const after: { mail: "bookingCancelled" | null } = { mail: null };

    await prisma.$transaction(async (tx) => {
      switch (input.action) {
        case "check-in":
          await move(tx, ["CONFIRMED"], "CHECKED_IN");
          break;
        case "check-out":
          await move(tx, ["CHECKED_IN"], "CHECKED_OUT");
          // Leaving early: tonight onwards can be sold again.
          await tx.roomNight.deleteMany({ where: { bookingId: id, date: { gte: dateOnly(today) } } });
          break;
        case "no-show":
          await move(tx, ["CONFIRMED"], "NO_SHOW");
          // The first night is charged; later nights go back on sale.
          await tx.roomNight.deleteMany({ where: { bookingId: id, date: { gt: dateOnly(today) } } });
          break;
        case "resolve": {
          const roomItem = b.items.find((i) => i.kind === "ROOM");
          if (roomItem) {
            const dates = stayDates(isoOf(b.checkIn), isoOf(b.checkOut));
            await tx.roomNight.deleteMany({ where: { bookingId: id } });
            const roomIds = await claimRooms(tx, {
              roomTypeId: roomItem.refId,
              dates,
              count: roomItem.qty,
              bookingId: id,
              holdExpiresAt: null,
              now: ctx.now(),
              prefer: roomMeta(roomItem.meta).roomIds,
            });
            if (roomIds.length < roomItem.qty) {
              throw conflict(
                "There's still no free room of this type for these dates. Free a room in the calendar, or cancel with a refund.",
              );
            }
          }
          for (const item of b.items.filter((i) => i.kind === "EXPERIENCE")) {
            const held = await tx.experienceSlot.findUnique({ where: { id: item.refId } });
            // NEEDS_ATTENTION only happens after the hold expired, which gave the seats back: take them again.
            if (held && !(await claimSeats(tx, item.refId, item.qty))) {
              throw conflict(
                "That experience session is full. Move the guest to another session, or cancel with a refund.",
              );
            }
          }
          await move(tx, ["NEEDS_ATTENTION"], "CONFIRMED");
          break;
        }
        case "cancel": {
          const paid = paidOf(full);
          const refund = input.refundPaisa ?? (await policyRefund(b));
          if (refund > paid) throw fail("refundPaisa", "The refund can't be more than the guest has paid.");
          await move(tx, ["HOLD", "PENDING_PAYMENT", "CONFIRMED", "NEEDS_ATTENTION"], "CANCELLED", {
            cancelledAt: ctx.now(),
            holdExpiresAt: null,
          });
          await releaseInventory(tx, b);
          await tx.payment.updateMany({
            where: { bookingId: id, status: "PENDING", amountPaisa: { gt: 0 } },
            data: { status: "CANCELLED" },
          });
          const paidWith = b.payments.find((p) => p.status === "PAID" && p.amountPaisa > 0);
          if (refund > 0 && paidWith) {
            await tx.payment.create({
              data: {
                bookingId: id,
                provider: paidWith.provider,
                amountPaisa: -refund,
                status: "PENDING",
                idempotencyKey: `refund:${id}:${randomToken(6)}`,
                raw: { note: input.note ?? "Cancelled by staff", by: actor.id },
              },
            });
          }
          if (b.status === "CONFIRMED" || b.status === "NEEDS_ATTENTION") after.mail = "bookingCancelled";
          break;
        }
      }
      await audit(tx, actor, {
        action: input.note ? `${input.action}: ${input.note}` : input.action,
        entity: "Booking",
        entityId: id,
        before,
        after: { status: (await tx.booking.findUniqueOrThrow({ where: { id }, select: { status: true } })).status },
      });
    }, TX);
    if (after.mail) await guestFacing.guestMail(id, after.mail);
    return detail(id);
  }

  async function setNotes(actor: Actor, id: string, input: z.output<typeof notesBody>) {
    const before = await prisma.booking.findUnique({ where: { id }, select: { staffNotes: true } });
    if (!before) throw notFound("Booking");
    await prisma.$transaction(async (tx) => {
      await tx.booking.update({ where: { id }, data: { staffNotes: input.staffNotes } });
      await audit(tx, actor, { action: "notes", entity: "Booking", entityId: id, before, after: input });
    });
    return detail(id);
  }

  async function recordPayment(actor: Actor, id: string, input: z.output<typeof paymentBody>) {
    const full = await prisma.booking.findUnique({ where: { id }, include });
    if (!full) throw notFound("Booking");
    if (!actionsOf(full, todayInNepal(ctx.now())).includes("record-payment")) {
      throw conflict("Nothing is owed on this booking.");
    }
    const owed = full.totalPaisa - paidOf(full);
    if (input.amountPaisa > owed) throw fail("amountPaisa", `Only ${(owed / 100).toFixed(2)} NPR is owed.`);
    await prisma.$transaction(async (tx) => {
      const p = await tx.payment.create({
        data: {
          bookingId: id,
          provider: input.provider,
          providerRef: input.reference ?? null,
          amountPaisa: input.amountPaisa,
          status: "PAID",
          idempotencyKey: `staff:${randomToken(12)}`,
          raw: { note: input.note ?? null, by: actor.id },
        },
      });
      await audit(tx, actor, {
        action: "payment recorded",
        entity: "Booking",
        entityId: id,
        after: { paymentId: p.id, ...input },
      });
    });
    return detail(id);
  }

  async function updateRefund(actor: Actor, paymentId: string, input: z.output<typeof refundUpdateBody>) {
    const p = await prisma.payment.findUnique({ where: { id: paymentId } });
    if (!p) throw notFound("Payment");
    if (p.amountPaisa >= 0 || p.status !== "PENDING") throw conflict("Only pending refunds can be updated.");
    await prisma.$transaction(async (tx) => {
      const r = await tx.payment.updateMany({
        where: { id: paymentId, status: "PENDING" },
        data: {
          status: input.status,
          ...(input.reference ? { providerRef: input.reference } : {}),
          raw: { ...((p.raw as object | null) ?? {}), note: input.note ?? noteOf(p.raw), refundedBy: actor.id },
        },
      });
      if (r.count !== 1) throw conflict("This refund changed a moment ago. Reload and try again.");
      await audit(tx, actor, {
        action: input.status === "REFUNDED" ? "refund sent" : "refund cancelled",
        entity: "Booking",
        entityId: p.bookingId,
        before: { status: p.status },
        after: input,
      });
    });
    return detail(p.bookingId);
  }

  async function quote(q: z.output<typeof quoteQuery>) {
    const dates = stayDates(q.checkIn, q.checkOut);
    if (q.checkOut <= q.checkIn) throw fail("checkOut", "Check-out must be after check-in.");
    const type = await prisma.roomType.findUnique({ where: { id: q.roomTypeId } });
    if (!type) throw fail("roomTypeId", "Choose a room type.");
    const plan = await prisma.ratePlan.findFirst({
      where: { roomTypeId: type.id, code: q.ratePlanCode },
      include: { overrides: { where: { date: { in: dates.map(dateOnly) } } } },
    });
    if (!plan) throw fail("ratePlanCode", "Choose a rate.");
    const settings = await readSettings(prisma);
    const { prices, closedDates } = nightlyPrices(
      dates,
      type.baseRatePaisa,
      new Map(plan.overrides.map((o) => [isoOf(o.date), { pricePaisa: o.pricePaisa, closed: o.closed }])),
    );
    return {
      free: (await freeRoomIds(prisma, type.id, dates, ctx.now())).length,
      price: priceStay({ nightlyPaisa: prices, rooms: q.rooms, ...settings.tax }),
      closedDates,
      prices,
      type,
      plan,
      dates,
    };
  }

  /** Walk-in / phone / email booking made by staff: confirmed straight away (closed dates don't apply to staff). */
  async function walkIn(actor: Actor, input: z.output<typeof walkInBody>) {
    const s = input.stay;
    const today = todayInNepal(ctx.now());
    if (s.checkIn < addDaysIso(today, -1))
      throw fail("stay.checkIn", "Check-in can be yesterday at the earliest (late arrivals).");
    if (stayDates(s.checkIn, s.checkOut).length > 60) throw fail("stay.checkOut", "Up to 60 nights per booking.");
    const q = await quote({
      checkIn: s.checkIn,
      checkOut: s.checkOut,
      rooms: s.rooms,
      roomTypeId: s.roomTypeId,
      ratePlanCode: s.ratePlanCode,
    });
    if (s.adults < s.rooms || s.adults > s.rooms * q.type.maxAdults || s.children > s.rooms * q.type.maxChildren) {
      throw fail(
        "stay.rooms",
        `A ${pick(q.type.name, "en")} sleeps up to ${String(q.type.maxAdults)} adults and ${String(q.type.maxChildren)} children per room.`,
      );
    }
    const guest =
      (input.guest.email
        ? await prisma.guest.findFirst({ where: { email: input.guest.email }, orderBy: { createdAt: "desc" } })
        : null) ??
      (await prisma.guest.create({
        data: {
          name: input.guest.name,
          email: input.guest.email,
          phone: input.guest.phone,
          country: input.guest.country ?? null,
        },
      }));

    const id = await prisma.$transaction(async (tx) => {
      let ref = newBookingRef();
      while (await tx.booking.findUnique({ where: { ref }, select: { id: true } })) ref = newBookingRef();
      const b = await tx.booking.create({
        data: {
          ref,
          guestId: guest.id,
          status: "CONFIRMED",
          checkIn: dateOnly(s.checkIn),
          checkOut: dateOnly(s.checkOut),
          adults: s.adults,
          children: s.children,
          totalPaisa: q.price.totalPaisa,
          taxPaisa: q.price.serviceChargePaisa + q.price.vatPaisa,
          source: input.source,
          notes: input.notes ?? null,
          locale: input.locale,
          breakdown: q.price as unknown as Prisma.InputJsonValue,
          createdAt: ctx.now(),
        },
      });
      const roomIds = await claimRooms(tx, {
        roomTypeId: q.type.id,
        dates: q.dates,
        count: s.rooms,
        bookingId: b.id,
        holdExpiresAt: null,
        now: ctx.now(),
      });
      if (roomIds.length < s.rooms) {
        throw new AppError(
          ErrorCode.ROOM_UNAVAILABLE,
          409,
          `Only ${String(roomIds.length)} ${pick(q.type.name, "en")} free for these dates.`,
        );
      }
      await tx.bookingItem.create({
        data: {
          bookingId: b.id,
          kind: "ROOM",
          refId: q.type.id,
          qty: s.rooms,
          unitPaisa: q.prices.reduce((a, n) => a + n, 0),
          meta: { ratePlanId: q.plan.id, ratePlanCode: q.plan.code, roomIds, nightly: q.prices },
        },
      });
      if (input.payment.status === "PAID" && q.price.totalPaisa > 0) {
        await tx.payment.create({
          data: {
            bookingId: b.id,
            provider: input.payment.provider,
            providerRef: input.payment.reference ?? null,
            amountPaisa: q.price.totalPaisa,
            status: "PAID",
            idempotencyKey: `staff:${randomToken(12)}`,
            raw: { note: "Recorded at booking", by: actor.id },
          },
        });
      }
      await audit(tx, actor, {
        action: `booked (${input.source})`,
        entity: "Booking",
        entityId: b.id,
        after: { ref, ...input.stay },
      });
      return b.id;
    }, TX);
    if (input.sendConfirmation) await guestFacing.guestMail(id, "bookingConfirmed");
    return detail(id);
  }

  async function calendar(q: z.output<typeof calendarQuery>) {
    const dates = Array.from({ length: q.days }, (_, i) => addDaysIso(q.from, i));
    const now = ctx.now();
    const [rooms, nights] = await Promise.all([
      prisma.room.findMany({
        where: { status: { not: "RETIRED" } },
        include: { roomType: { select: { id: true, name: true, sortOrder: true } } },
        orderBy: [{ roomType: { sortOrder: "asc" } }, { number: "asc" }],
      }),
      prisma.roomNight.findMany({
        where: {
          date: { gte: dateOnly(q.from), lte: dateOnly(dates[dates.length - 1] ?? q.from) },
          OR: [{ holdExpiresAt: null }, { holdExpiresAt: { gt: now } }],
        },
        include: { booking: { select: { id: true, ref: true, status: true, guest: { select: { name: true } } } } },
      }),
    ]);
    return {
      dates,
      rooms: rooms.map((r) => ({
        id: r.id,
        number: r.number,
        status: r.status,
        roomType: { id: r.roomType.id, name: pick(r.roomType.name, "en") },
      })),
      nights: nights.map((n) => ({
        roomId: n.roomId,
        date: isoOf(n.date),
        bookingId: n.booking?.id ?? null,
        ref: n.booking?.ref ?? null,
        guest: n.booking?.guest?.name ?? null,
        state:
          n.holdExpiresAt !== null
            ? ("hold" as const)
            : n.booking?.status === "CHECKED_IN"
              ? ("checked-in" as const)
              : n.booking?.status === "CHECKED_OUT"
                ? ("checked-out" as const)
                : n.booking?.status === "NEEDS_ATTENTION"
                  ? ("attention" as const)
                  : ("confirmed" as const),
      })),
    };
  }

  return {
    list,
    exportCsv,
    detail,
    changeStatus,
    setNotes,
    recordPayment,
    updateRefund,
    quote: async (q: z.output<typeof quoteQuery>) => {
      const r = await quote(q);
      return { free: r.free, price: r.price, closedDates: r.closedDates };
    },
    walkIn,
    calendar,
  };
}
