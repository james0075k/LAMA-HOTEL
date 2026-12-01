import { browserApi } from "@/lib/api/client";
import type { components } from "@/lib/api/schema";

/* Booking calls from the browser + one error shape for the UI. */

export type BookingView = components["schemas"]["BookingView"];
export type Availability = components["schemas"]["Availability"];
export type RoomOffer = components["schemas"]["RoomOffer"];
export type RatePlanOffer = components["schemas"]["RatePlanOffer"];
export type PriceBreakdown = components["schemas"]["PriceBreakdown"];
export type PaymentRedirect = components["schemas"]["PaymentRedirect"];
export type Experience = components["schemas"]["Experience"];
export type Slot = components["schemas"]["ExperienceSlot"];
export type ProviderId = components["schemas"]["PaymentProviders"]["providers"][number];

export interface ApiFailure {
  status: number;
  /** API error code (ROOM_UNAVAILABLE, HOLD_EXPIRED, …) or NETWORK / UNKNOWN. */
  code: string;
  message: string;
  fields: Record<string, string>;
}

export class BookingApiError extends Error {
  constructor(public readonly failure: ApiFailure) {
    super(failure.message);
  }
}

interface ErrorBody {
  error?: { code?: string; message?: string; details?: { path?: string; message?: string }[] };
}

async function unwrap<T>(call: Promise<{ data?: T; error?: unknown; response: Response }>): Promise<T> {
  let r: { data?: T; error?: unknown; response: Response };
  try {
    r = await call;
  } catch {
    throw new BookingApiError({ status: 0, code: "NETWORK", message: "", fields: {} });
  }
  if (r.response.ok && r.data !== undefined) return r.data;
  const body = r.error as ErrorBody | undefined;
  const fields: Record<string, string> = {};
  for (const d of body?.error?.details ?? [])
    if (d.path && d.message && !(d.path in fields)) fields[d.path] = d.message;
  throw new BookingApiError({
    status: r.response.status,
    code: r.response.status === 429 ? "RATE_LIMITED" : (body?.error?.code ?? "UNKNOWN"),
    message: body?.error?.message ?? "",
    fields,
  });
}

const api = () => browserApi();

export const bookingApi = {
  availability: (q: {
    checkIn: string;
    checkOut: string;
    adults: number;
    children: number;
    rooms: number;
    promo?: string;
    locale: "en" | "ne";
  }) => unwrap(api().GET("/v1/availability", { params: { query: q } })),
  experiences: (locale: "en" | "ne") => unwrap(api().GET("/v1/experiences", { params: { query: { locale } } })),
  slots: (slug: string, from: string, days: number) =>
    unwrap(api().GET("/v1/experiences/{slug}/slots", { params: { path: { slug }, query: { from, days } } })),
  providers: () => unwrap(api().GET("/v1/payments/providers")),
  hold: (body: components["schemas"]["HoldRequest"], key: string) =>
    unwrap(api().POST("/v1/bookings/hold", { body, headers: { "Idempotency-Key": key } })),
  get: (ref: string, token: string, locale: "en" | "ne") =>
    unwrap(api().GET("/v1/bookings/{ref}", { params: { path: { ref }, query: { token, locale } } })),
  checkout: (ref: string, body: components["schemas"]["CheckoutRequest"], key: string) =>
    unwrap(
      api().POST("/v1/bookings/{ref}/checkout", {
        params: { path: { ref } },
        body,
        headers: { "Idempotency-Key": key },
      }),
    ),
  recheck: (ref: string, token: string) =>
    unwrap(api().POST("/v1/bookings/{ref}/recheck", { params: { path: { ref } }, body: { token } })),
  cancel: (ref: string, token: string) =>
    unwrap(api().POST("/v1/bookings/{ref}/cancel", { params: { path: { ref } }, body: { token } })),
};

/** Send the browser to the gateway: plain redirect, or an auto-submitted form POST (eSewa). */
export function goToPayment(r: PaymentRedirect): void {
  if (r.kind === "redirect") {
    window.location.assign(r.url);
    return;
  }
  if (r.kind === "form") {
    const form = document.createElement("form");
    form.method = "POST";
    form.action = r.action;
    for (const [name, value] of Object.entries(r.fields)) {
      const input = document.createElement("input");
      input.type = "hidden";
      input.name = name;
      input.value = value;
      form.appendChild(input);
    }
    document.body.appendChild(form);
    form.submit();
  }
}

export function randomKey(): string {
  const bytes = new Uint8Array(18);
  crypto.getRandomValues(bytes);
  return Array.from(bytes, (b) => b.toString(16).padStart(2, "0")).join("");
}
