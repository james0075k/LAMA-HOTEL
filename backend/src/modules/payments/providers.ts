import { createHmac } from "node:crypto";
import { z } from "zod";
import type { Env } from "../../config/env";
import { safeEqual } from "../../lib/crypto";
import { AppError, ErrorCode } from "../../lib/errors";
import { logger } from "../../lib/logger";

/*
 * One interface for every gateway (yolmo-booking-engine). Rules: amounts in the provider's unit, our payment id as
 * the order id, and a payment is PAID only after a server-to-server check (lookup / status API) confirms the status
 * AND the amount. Redirect query parameters are never trusted on their own.
 */

export type ProviderId = "KHALTI" | "ESEWA" | "CARD";

export interface InitiateInput {
  paymentId: string;
  bookingRef: string;
  amountPaisa: number;
  customer: { name: string; email: string; phone: string };
}

/** Where the browser goes next: a plain redirect, or an auto-submitted form POST (eSewa). */
export type PaymentRedirect =
  { kind: "redirect"; url: string } | { kind: "form"; action: string; fields: Record<string, string> };

export interface InitiateResult {
  redirect: PaymentRedirect;
  /** Gateway's id for this attempt (Khalti pidx, card session id) — what verify() looks up. */
  providerRef: string | null;
  raw: unknown;
}

export interface PaymentRecord {
  id: string;
  providerRef: string | null;
  amountPaisa: number;
}

export type Verification =
  | { status: "paid"; providerRef: string; raw: unknown }
  | { status: "pending" | "failed"; reason: string; raw: unknown };

export interface PaymentProvider {
  id: ProviderId;
  initiate(input: InitiateInput): Promise<InitiateResult>;
  /** `query` = what the gateway put on the return URL. Used only to find/cross-check — never as proof. */
  verify(payment: PaymentRecord, query: Record<string, string>): Promise<Verification>;
}

const TIMEOUT_MS = 10_000;

function unavailable(name: string): AppError {
  return new AppError(
    ErrorCode.PAYMENT_UNAVAILABLE,
    503,
    `${name} isn't responding right now. Your room is still held — try again in a moment or choose another way to pay.`,
  );
}

async function callJson<T extends z.ZodType>(
  name: string,
  url: string,
  init: RequestInit,
  schema: T,
): Promise<{ data: z.output<T>; raw: unknown }> {
  let res: Response;
  try {
    res = await fetch(url, { ...init, signal: AbortSignal.timeout(TIMEOUT_MS) });
  } catch (err) {
    logger.warn({ err, provider: name, url }, "payment gateway unreachable");
    throw unavailable(name);
  }
  const raw: unknown = await res.json().catch(() => null);
  const parsed = schema.safeParse(raw);
  if (!res.ok || !parsed.success) {
    logger.warn({ provider: name, status: res.status, raw }, "payment gateway returned an unexpected response");
    throw unavailable(name);
  }
  return { data: parsed.data, raw };
}

/** paisa → rupees as the gateways expect them: "12500" or "12500.5". */
export function paisaToRupees(paisa: number): string {
  const whole = Math.trunc(paisa / 100);
  const frac = paisa % 100;
  return frac === 0 ? String(whole) : `${String(whole)}.${String(frac).padStart(2, "0").replace(/0$/, "")}`;
}

/** "1,500.0" / "1500" → paisa (eSewa echoes amounts with decimals and sometimes thousands separators). */
export function rupeesToPaisa(value: string | number): number {
  const n = Number(String(value).replaceAll(",", ""));
  if (!Number.isFinite(n)) return Number.NaN;
  return Math.round(n * 100);
}

/* ───────────────────────── Khalti ePayment v2 ───────────────────────── */

const khaltiInitiateRes = z.object({ pidx: z.string().min(1), payment_url: z.url() });
const khaltiLookupRes = z.object({
  pidx: z.string(),
  total_amount: z.number().int(),
  status: z.string(),
  transaction_id: z.string().nullable().optional(),
});

export function khaltiProvider(opts: { secretKey: string; baseUrl: string; returnUrl: string; websiteUrl: string }) {
  const headers = { Authorization: `Key ${opts.secretKey}`, "Content-Type": "application/json" };
  const provider: PaymentProvider = {
    id: "KHALTI",
    async initiate(input) {
      const body = {
        return_url: opts.returnUrl,
        website_url: opts.websiteUrl,
        amount: input.amountPaisa, // Khalti takes paisa
        purchase_order_id: input.paymentId,
        purchase_order_name: `Yolmo Hotel ${input.bookingRef}`,
        customer_info: { name: input.customer.name, email: input.customer.email, phone: input.customer.phone },
      };
      const { data, raw } = await callJson(
        "Khalti",
        `${opts.baseUrl}/epayment/initiate/`,
        { method: "POST", headers, body: JSON.stringify(body) },
        khaltiInitiateRes,
      );
      return { redirect: { kind: "redirect", url: data.payment_url }, providerRef: data.pidx, raw };
    },
    async verify(payment, query) {
      if (!payment.providerRef) return { status: "failed", reason: "no pidx stored", raw: query };
      if (query.pidx !== undefined && query.pidx !== payment.providerRef) {
        return { status: "failed", reason: "pidx on the return URL doesn't match this payment", raw: query };
      }
      const { data, raw } = await callJson(
        "Khalti",
        `${opts.baseUrl}/epayment/lookup/`,
        { method: "POST", headers, body: JSON.stringify({ pidx: payment.providerRef }) },
        khaltiLookupRes,
      );
      if (data.status === "Completed") {
        if (data.total_amount !== payment.amountPaisa) {
          return { status: "failed", reason: `amount mismatch: ${String(data.total_amount)}`, raw };
        }
        return { status: "paid", providerRef: data.transaction_id ?? data.pidx, raw };
      }
      if (data.status === "Pending" || data.status === "Initiated") {
        return { status: "pending", reason: data.status, raw };
      }
      return { status: "failed", reason: data.status, raw };
    },
  };
  return provider;
}

/* ───────────────────────── eSewa ePay v2 ───────────────────────── */

export function esewaSignature(message: string, secret: string): string {
  return createHmac("sha256", secret).update(message).digest("base64");
}

const esewaReturnData = z.object({
  transaction_code: z.string().optional(),
  status: z.string(),
  total_amount: z.union([z.string(), z.number()]),
  transaction_uuid: z.string(),
  product_code: z.string(),
  signed_field_names: z.string(),
  signature: z.string(),
});
const esewaStatusRes = z.object({
  status: z.string(),
  ref_id: z.string().nullable().optional(),
  total_amount: z.union([z.string(), z.number()]).optional(),
});

export function esewaProvider(opts: {
  productCode: string;
  secretKey: string;
  formUrl: string;
  statusUrl: string;
  successUrl: string;
  failureUrl: (paymentId: string) => string;
}) {
  const provider: PaymentProvider = {
    id: "ESEWA",
    initiate(input) {
      const total = paisaToRupees(input.amountPaisa); // eSewa takes rupees
      const fields: Record<string, string> = {
        amount: total,
        tax_amount: "0",
        product_service_charge: "0",
        product_delivery_charge: "0",
        total_amount: total,
        transaction_uuid: input.paymentId,
        product_code: opts.productCode,
        success_url: opts.successUrl,
        failure_url: opts.failureUrl(input.paymentId),
        signed_field_names: "total_amount,transaction_uuid,product_code",
      };
      fields.signature = esewaSignature(
        `total_amount=${total},transaction_uuid=${input.paymentId},product_code=${opts.productCode}`,
        opts.secretKey,
      );
      return Promise.resolve({
        redirect: { kind: "form", action: opts.formUrl, fields },
        providerRef: null,
        raw: null,
      });
    },
    async verify(payment, query) {
      if (!query.data) return { status: "failed", reason: "eSewa returned without payment data", raw: query };
      let decoded: unknown;
      try {
        decoded = JSON.parse(Buffer.from(query.data, "base64").toString("utf8"));
      } catch {
        return { status: "failed", reason: "unreadable eSewa data", raw: query };
      }
      const parsed = esewaReturnData.safeParse(decoded);
      if (!parsed.success) return { status: "failed", reason: "unexpected eSewa data", raw: decoded };
      const d = parsed.data;
      const values = d as unknown as Record<string, unknown>;
      const message = d.signed_field_names
        .split(",")
        .map((f) => {
          const v = values[f];
          return `${f}=${typeof v === "string" || typeof v === "number" ? String(v) : ""}`;
        })
        .join(",");
      if (!safeEqual(esewaSignature(message, opts.secretKey), d.signature)) {
        return { status: "failed", reason: "bad eSewa signature", raw: decoded };
      }
      if (d.transaction_uuid !== payment.id || d.product_code !== opts.productCode) {
        return { status: "failed", reason: "eSewa data is for another payment", raw: decoded };
      }
      // Signed redirect data is still not proof of payment: ask eSewa's status API.
      const url = new URL(opts.statusUrl);
      url.searchParams.set("product_code", opts.productCode);
      url.searchParams.set("total_amount", paisaToRupees(payment.amountPaisa));
      url.searchParams.set("transaction_uuid", payment.id);
      const { data, raw } = await callJson("eSewa", url.toString(), { method: "GET" }, esewaStatusRes);
      if (data.status === "COMPLETE") {
        if (data.total_amount !== undefined && rupeesToPaisa(data.total_amount) !== payment.amountPaisa) {
          return { status: "failed", reason: `amount mismatch: ${String(data.total_amount)}`, raw };
        }
        if (rupeesToPaisa(d.total_amount) !== payment.amountPaisa) {
          return { status: "failed", reason: `amount mismatch: ${String(d.total_amount)}`, raw };
        }
        return { status: "paid", providerRef: data.ref_id ?? d.transaction_code ?? payment.id, raw };
      }
      if (data.status === "PENDING" || data.status === "AMBIGUOUS")
        return { status: "pending", reason: data.status, raw };
      return { status: "failed", reason: data.status, raw };
    },
  };
  return provider;
}

/* ───────────────────────── Card (mock until the gateway is chosen) ───────────────────────── */

const mockSessionRes = z.object({ id: z.string(), url: z.url() });
const mockStatusRes = z.object({
  id: z.string(),
  status: z.enum(["open", "paid", "failed"]),
  amount: z.number().int(),
});

/** Hosted-page card flow against scripts/mock-gateway.ts. A real gateway implements the same two calls. */
export function mockCardProvider(opts: { baseUrl: string; returnUrl: (paymentId: string) => string }) {
  const provider: PaymentProvider = {
    id: "CARD",
    async initiate(input) {
      const { data, raw } = await callJson(
        "The card gateway",
        `${opts.baseUrl}/card/sessions`,
        {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            amount: input.amountPaisa,
            reference: input.paymentId,
            return_url: opts.returnUrl(input.paymentId),
          }),
        },
        mockSessionRes,
      );
      return { redirect: { kind: "redirect", url: data.url }, providerRef: data.id, raw };
    },
    async verify(payment) {
      if (!payment.providerRef) return { status: "failed", reason: "no session stored", raw: null };
      const { data, raw } = await callJson(
        "The card gateway",
        `${opts.baseUrl}/card/sessions/${encodeURIComponent(payment.providerRef)}`,
        { method: "GET" },
        mockStatusRes,
      );
      if (data.status === "paid") {
        if (data.amount !== payment.amountPaisa) {
          return { status: "failed", reason: `amount mismatch: ${String(data.amount)}`, raw };
        }
        return { status: "paid", providerRef: data.id, raw };
      }
      return data.status === "open"
        ? { status: "pending", reason: "open", raw }
        : { status: "failed", reason: "declined", raw };
    },
  };
  return provider;
}

/* ───────────────────────── Registry ───────────────────────── */

const URLS = {
  sandbox: {
    khalti: "https://dev.khalti.com/api/v2",
    esewaForm: "https://rc-epay.esewa.com.np/api/epay/main/v2/form",
    esewaStatus: "https://rc.esewa.com.np/api/epay/transaction/status/",
  },
  live: {
    khalti: "https://khalti.com/api/v2",
    esewaForm: "https://epay.esewa.com.np/api/epay/main/v2/form",
    esewaStatus: "https://epay.esewa.com.np/api/epay/transaction/status/",
  },
} as const;

/** Providers that are configured, in the order guests see them. Return URLs go through the site origin (/v1). */
export function configuredProviders(env: Env): Map<ProviderId, PaymentProvider> {
  const urls = URLS[env.PAYMENTS_MODE];
  const site = env.FRONTEND_URL.replace(/\/$/, "");
  const map = new Map<ProviderId, PaymentProvider>();
  if (env.KHALTI_SECRET_KEY) {
    map.set(
      "KHALTI",
      khaltiProvider({
        secretKey: env.KHALTI_SECRET_KEY,
        baseUrl: (env.KHALTI_BASE_URL ?? urls.khalti).replace(/\/$/, ""),
        returnUrl: `${site}/v1/payments/khalti/return`,
        websiteUrl: site,
      }),
    );
  }
  if (env.ESEWA_PRODUCT_CODE && env.ESEWA_SECRET_KEY) {
    map.set(
      "ESEWA",
      esewaProvider({
        productCode: env.ESEWA_PRODUCT_CODE,
        secretKey: env.ESEWA_SECRET_KEY,
        formUrl: env.ESEWA_FORM_URL ?? urls.esewaForm,
        statusUrl: env.ESEWA_STATUS_URL ?? urls.esewaStatus,
        successUrl: `${site}/v1/payments/esewa/return`,
        failureUrl: (id) => `${site}/v1/payments/esewa/failed/${id}`,
      }),
    );
  }
  if (env.CARD_GATEWAY === "mock" && env.MOCK_GATEWAY_URL) {
    const base = env.MOCK_GATEWAY_URL.replace(/\/$/, "");
    map.set("CARD", mockCardProvider({ baseUrl: base, returnUrl: (id) => `${site}/v1/payments/card/return/${id}` }));
  }
  return map;
}
