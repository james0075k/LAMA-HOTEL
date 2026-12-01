import { z } from "zod";
import { BookingStatus, PaymentStatus, Provider } from "../../generated/prisma/enums";
import { isoDateSchema } from "../../lib/dates";
import { localeSchema } from "../../lib/i18n";
import { slugSchema } from "../../lib/http";
import { emailSchema } from "../auth/schema";

export const MAX_NIGHTS = 30;
export const MAX_DAYS_AHEAD = 365;

const lineSchema = z.object({
  kind: z.enum(["rooms", "extraGuests", "promo", "addOn", "serviceCharge", "vat", "voucher"]),
  label: z.string(),
  amountPaisa: z.number().int(),
});

export const priceBreakdownSchema = z
  .object({
    lines: z.array(lineSchema),
    roomsPaisa: z.number().int(),
    discountPaisa: z.number().int(),
    addOnsPaisa: z.number().int(),
    subtotalPaisa: z.number().int(),
    serviceChargePaisa: z.number().int(),
    vatPaisa: z.number().int(),
    voucherPaisa: z.number().int(),
    totalPaisa: z.number().int(),
  })
  .meta({ id: "PriceBreakdown" });

/* ── Availability ── */

export const availabilityQuery = z.object({
  checkIn: isoDateSchema,
  checkOut: isoDateSchema,
  adults: z.coerce.number().int().min(1).max(40).default(2),
  children: z.coerce.number().int().min(0).max(40).default(0),
  rooms: z.coerce.number().int().min(1).max(20).default(1),
  promo: z.string().trim().max(40).optional(),
  locale: localeSchema,
});

export const ratePlanOfferSchema = z
  .object({
    code: z.string(),
    name: z.string(),
    refundable: z.boolean(),
    breakfastIncluded: z.boolean(),
    cancellationDays: z.number().int(),
    /** ISO date-time (UTC) until which the stay can be cancelled for a full refund; null = non-refundable. */
    freeCancellationUntil: z.string().nullable(),
    minNights: z.number().int(),
    /** Why this plan can't be booked for these dates (closed date, minimum stay), or null. */
    unavailableReason: z.string().nullable(),
    nightlyPaisa: z.array(z.number().int()),
    price: priceBreakdownSchema,
  })
  .meta({ id: "RatePlanOffer" });

export const roomOfferSchema = z
  .object({
    roomType: z.object({
      id: z.string(),
      slug: z.string(),
      name: z.string(),
      maxAdults: z.number(),
      maxChildren: z.number(),
    }),
    roomsLeft: z.number().int(),
    /** Guests fit into the requested number of rooms of this type. */
    fits: z.boolean(),
    plans: z.array(ratePlanOfferSchema),
  })
  .meta({ id: "RoomOffer" });

export const availabilitySchema = z
  .object({
    checkIn: z.string(),
    checkOut: z.string(),
    nights: z.number().int(),
    rooms: z.number().int(),
    adults: z.number().int(),
    children: z.number().int(),
    promo: z.object({ code: z.string(), valid: z.boolean(), message: z.string() }).nullable(),
    offers: z.array(roomOfferSchema),
  })
  .meta({ id: "Availability" });

/* ── Experience slots ── */

export const slotsQuery = z.object({
  from: isoDateSchema.optional(),
  days: z.coerce.number().int().min(1).max(60).default(14),
});

export const slotSchema = z
  .object({ id: z.string(), startsAt: z.date(), capacity: z.number().int(), left: z.number().int() })
  .meta({ id: "ExperienceSlot" });

/* ── Hold ── */

export const holdBody = z
  .object({
    stay: z
      .object({
        checkIn: isoDateSchema,
        checkOut: isoDateSchema,
        adults: z.number().int().min(1).max(40),
        children: z.number().int().min(0).max(40),
        rooms: z.number().int().min(1).max(20),
        roomType: slugSchema,
        ratePlan: z.string().min(1).max(40),
      })
      .optional(),
    experiences: z
      .array(z.object({ slotId: z.string().min(1).max(64), guests: z.number().int().min(1).max(40) }))
      .max(6)
      .default([]),
    promo: z.string().trim().max(40).optional(),
    locale: localeSchema,
  })
  .refine((b) => b.stay !== undefined || b.experiences.length > 0, {
    error: "Choose a room or an experience to book.",
    path: ["stay"],
  })
  .meta({ id: "HoldRequest" });

export const idempotencyKeySchema = z
  .string()
  .regex(/^[A-Za-z0-9_-]{8,100}$/, "Idempotency-Key must be 8–100 letters, digits, - or _");

/* ── Checkout ── */

export const providerSchema = z.enum(["KHALTI", "ESEWA", "CARD"]);

export const checkoutBody = z
  .object({
    token: z.string().min(10).max(100),
    provider: providerSchema,
    guest: z.object({
      name: z.string().trim().min(2, "Add your full name.").max(120),
      email: emailSchema,
      phone: z
        .string()
        .trim()
        .regex(/^\+?[0-9 ()-]{7,20}$/, "Add a phone number with country code, e.g. +977 98…"),
      country: z.string().trim().max(60).optional(),
    }),
    notes: z.string().trim().max(1000).optional(),
    marketingOptIn: z.boolean().default(false),
  })
  .meta({ id: "CheckoutRequest" });

export const paymentRedirectSchema = z
  .discriminatedUnion("kind", [
    z.object({ kind: z.literal("redirect"), url: z.string() }),
    z.object({ kind: z.literal("form"), action: z.string(), fields: z.record(z.string(), z.string()) }),
    /** Nothing to pay (e.g. a 100 % promo): the booking is already confirmed. */
    z.object({ kind: z.literal("confirmed") }),
  ])
  .meta({ id: "PaymentRedirect" });

/* ── Booking view (guest) ── */

export const refParams = z.object({ ref: z.string().regex(/^YLM-[2-9A-HJ-NP-Z]{5}$/, "Not a booking reference") });
export const tokenQuery = z.object({ token: z.string().min(10).max(100), locale: localeSchema });
export const tokenBody = z.object({ token: z.string().min(10).max(100) }).meta({ id: "BookingTokenRequest" });

export const bookingViewSchema = z
  .object({
    ref: z.string(),
    token: z.string(),
    status: z.enum(BookingStatus),
    locale: z.string(),
    holdExpiresAt: z.date().nullable(),
    checkIn: z.string(),
    checkOut: z.string(),
    nights: z.number().int(),
    adults: z.number().int(),
    children: z.number().int(),
    stay: z
      .object({
        roomType: z.object({ slug: z.string(), name: z.string() }),
        rooms: z.number().int(),
        ratePlan: z.object({
          code: z.string(),
          name: z.string(),
          refundable: z.boolean(),
          breakfastIncluded: z.boolean(),
          cancellationDays: z.number().int(),
        }),
      })
      .nullable(),
    experiences: z.array(
      z.object({
        slug: z.string(),
        name: z.string(),
        startsAt: z.date(),
        guests: z.number().int(),
        unitPaisa: z.number().int(),
      }),
    ),
    price: priceBreakdownSchema,
    totalPaisa: z.number().int(),
    paidPaisa: z.number().int(),
    refundPaisa: z.number().int(),
    guest: z.object({ name: z.string(), email: z.string(), phone: z.string().nullable() }).nullable(),
    payments: z.array(
      z.object({ provider: z.enum(Provider), status: z.enum(PaymentStatus), amountPaisa: z.number().int() }),
    ),
    cancellation: z.object({
      /** Guest can cancel online now. */
      allowed: z.boolean(),
      /** Full refund if cancelled now. */
      refundable: z.boolean(),
      freeUntil: z.string().nullable(),
    }),
    cancelledAt: z.date().nullable(),
  })
  .meta({ id: "BookingView" });

export type BookingView = z.input<typeof bookingViewSchema>;

export const providersSchema = z.object({ providers: z.array(providerSchema) }).meta({ id: "PaymentProviders" });

export const promoBody = z.object({ code: z.string().trim().min(1).max(40) }).meta({ id: "PromoValidateRequest" });
export const promoResultSchema = z
  .object({
    valid: z.boolean(),
    code: z.string(),
    percentOff: z.number().nullable(),
    amountOffPaisa: z.number().int().nullable(),
    message: z.string(),
  })
  .meta({ id: "PromoValidateResult" });
