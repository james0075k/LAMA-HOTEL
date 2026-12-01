import { z } from "zod";
import { BookingStatus, PaymentStatus, Provider } from "../../generated/prisma/enums";
import { isoDateSchema } from "../../lib/dates";
import { localeSchema } from "../../lib/i18n";
import { pageQuerySchema } from "../../lib/pagination";
import { priceBreakdownSchema } from "../bookings/schema";

export const SOURCES = ["direct", "walk-in", "phone", "email", "ota", "other"] as const;

export const adminBookingQuery = pageQuerySchema.extend({
  status: z.enum(BookingStatus).optional(),
  /** Stays overlapping [from, to] (check-in date range for experience-only bookings). */
  from: isoDateSchema.optional(),
  to: isoDateSchema.optional(),
  /** Reference, guest name, email or phone. */
  q: z.string().trim().max(80).optional(),
  source: z.enum(SOURCES).optional(),
});

export const adminBookingRowSchema = z
  .object({
    id: z.string(),
    ref: z.string(),
    status: z.enum(BookingStatus),
    source: z.string(),
    checkIn: z.string(),
    checkOut: z.string(),
    nights: z.number().int(),
    adults: z.number().int(),
    children: z.number().int(),
    guest: z.object({ id: z.string(), name: z.string(), email: z.string(), phone: z.string().nullable() }).nullable(),
    rooms: z.array(z.string()),
    roomType: z.string().nullable(),
    experiences: z.number().int(),
    totalPaisa: z.number().int(),
    paidPaisa: z.number().int(),
    /** Total minus paid (positive = guest still owes; e.g. pay at hotel). */
    balancePaisa: z.number().int(),
    createdAt: z.date(),
  })
  .meta({ id: "AdminBookingRow" });

const paymentSchema = z.object({
  id: z.string(),
  provider: z.enum(Provider),
  providerRef: z.string().nullable(),
  amountPaisa: z.number().int(),
  status: z.enum(PaymentStatus),
  note: z.string().nullable(),
  createdAt: z.date(),
  updatedAt: z.date(),
});

export const adminBookingSchema = adminBookingRowSchema
  .extend({
    locale: z.string(),
    notes: z.string().nullable(),
    staffNotes: z.string().nullable(),
    holdExpiresAt: z.date().nullable(),
    cancelledAt: z.date().nullable(),
    ratePlan: z.object({ code: z.string(), name: z.string(), refundable: z.boolean() }).nullable(),
    experienceItems: z.array(z.object({ name: z.string(), startsAt: z.date(), guests: z.number().int() })),
    // Union, not .nullable(): .nullable() on a named schema renders as allOf (never null) in OpenAPI.
    price: z.union([priceBreakdownSchema, z.null()]),
    payments: z.array(paymentSchema),
    promoCode: z.string().nullable(),
    /** What staff may do next, so the UI shows only valid buttons. */
    actions: z.array(z.enum(["check-in", "check-out", "no-show", "cancel", "resolve", "record-payment"])),
    history: z.array(z.object({ action: z.string(), by: z.string().nullable(), at: z.date() })),
    manageUrl: z.string(),
  })
  .meta({ id: "AdminBooking" });

export const statusBody = z
  .object({
    action: z.enum(["check-in", "check-out", "no-show", "cancel", "resolve"]),
    /** cancel only: amount to refund (0 … paid). Defaults to the policy amount. */
    refundPaisa: z.number().int().min(0).optional(),
    note: z.string().trim().max(1000).optional(),
  })
  .meta({ id: "AdminBookingStatusChange" });

export const notesBody = z
  .object({ staffNotes: z.string().trim().max(4000).nullable() })
  .meta({ id: "AdminBookingNotes" });

export const paymentBody = z
  .object({
    provider: z.enum(Provider),
    amountPaisa: z.number().int().positive(),
    reference: z.string().trim().max(120).optional(),
    note: z.string().trim().max(500).optional(),
  })
  .meta({ id: "AdminPaymentRecord" });

export const refundUpdateBody = z
  .object({
    status: z.enum(["REFUNDED", "CANCELLED"]),
    reference: z.string().trim().max(120).optional(),
    note: z.string().trim().max(500).optional(),
  })
  .meta({ id: "AdminRefundUpdate" });

export const walkInBody = z
  .object({
    stay: z.object({
      checkIn: isoDateSchema,
      checkOut: isoDateSchema,
      adults: z.number().int().min(1).max(40),
      children: z.number().int().min(0).max(40),
      rooms: z.number().int().min(1).max(20),
      roomTypeId: z.string().min(1),
      ratePlanCode: z.string().min(1).max(40),
    }),
    guest: z.object({
      name: z.string().trim().min(2).max(120),
      email: z.union([z.literal(""), z.email().trim().toLowerCase()]).default(""),
      phone: z
        .string()
        .trim()
        .regex(/^\+?[0-9 ()-]{7,20}$/, "Add a phone number, e.g. +977 98…"),
      country: z.string().trim().max(60).optional(),
    }),
    source: z.enum(["walk-in", "phone", "email", "ota", "other"]),
    /** Paid now (recorded offline) or left as a balance to collect at the hotel. */
    payment: z.discriminatedUnion("status", [
      z.object({
        status: z.literal("PAID"),
        provider: z.enum(Provider),
        reference: z.string().trim().max(120).optional(),
      }),
      z.object({ status: z.literal("UNPAID") }),
    ]),
    notes: z.string().trim().max(1000).optional(),
    locale: localeSchema,
    sendConfirmation: z.boolean().default(true),
  })
  .meta({ id: "AdminWalkInBooking" });

export const quoteQuery = z.object({
  checkIn: isoDateSchema,
  checkOut: isoDateSchema,
  rooms: z.coerce.number().int().min(1).max(20).default(1),
  roomTypeId: z.string().min(1),
  ratePlanCode: z.string().min(1).max(40),
});

export const quoteSchema = z
  .object({ free: z.number().int(), price: priceBreakdownSchema, closedDates: z.array(z.string()) })
  .meta({ id: "AdminQuote" });

export const calendarQuery = z.object({
  from: isoDateSchema,
  days: z.coerce.number().int().min(1).max(31).default(14),
});

export const calendarSchema = z
  .object({
    dates: z.array(z.string()),
    rooms: z.array(
      z.object({
        id: z.string(),
        number: z.string(),
        status: z.string(),
        roomType: z.object({ id: z.string(), name: z.string() }),
      }),
    ),
    nights: z.array(
      z.object({
        roomId: z.string(),
        date: z.string(),
        bookingId: z.string().nullable(),
        ref: z.string().nullable(),
        guest: z.string().nullable(),
        state: z.enum(["hold", "confirmed", "checked-in", "checked-out", "attention"]),
      }),
    ),
  })
  .meta({ id: "AdminCalendar" });
