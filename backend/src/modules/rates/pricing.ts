import { applyPercent, assertPaisa } from "../../lib/money";

/*
 * Price maths for rooms and experiences — pure functions, integer paisa, 100 % unit-tested (yolmo-booking-engine).
 * Order: nightly (override ?? base) × rooms → + extra guest fees → − promo (never below 0) → + add-ons
 * → service charge (on subtotal) → VAT (on subtotal + service charge) → − voucher (applied last, never below 0).
 * Rounding: half-even, once per line. The UI shows exactly these lines; the client never computes what it charges.
 */

export interface Promo {
  /** 1–100. Exactly one of percentOff / amountOffPaisa is set. */
  percentOff?: number | null;
  amountOffPaisa?: number | null;
}

export interface LineItem {
  /** Stable key for the UI to translate: "rooms", "extraGuests", "promo", "addOn", "serviceCharge", "vat", "voucher". */
  kind: "rooms" | "extraGuests" | "promo" | "addOn" | "serviceCharge" | "vat" | "voucher";
  label: string;
  amountPaisa: number;
}

export interface PriceInput {
  /** Price of ONE room for each night of the stay, in order. Empty for experience-only orders. */
  nightlyPaisa: number[];
  rooms: number;
  /** Total extra-guest fees for the whole stay (already per night × guests). */
  extraGuestsPaisa?: number;
  promo?: Promo | null;
  addOns?: { label: string; unitPaisa: number; qty: number }[];
  serviceChargePercent: number;
  vatPercent: number;
  /** Gift-voucher balance available; only what is needed is used. */
  voucherPaisa?: number;
}

export interface PriceBreakdown {
  lines: LineItem[];
  roomsPaisa: number;
  discountPaisa: number;
  addOnsPaisa: number;
  /** Rooms + extras − promo + add-ons: the base for service charge. */
  subtotalPaisa: number;
  serviceChargePaisa: number;
  vatPaisa: number;
  voucherPaisa: number;
  /** Amount due now. */
  totalPaisa: number;
}

function checkInt(n: number, what: string): void {
  if (!Number.isSafeInteger(n) || n < 0)
    throw new RangeError(`${what} must be a non-negative integer, got ${String(n)}`);
}

/** Discount for a promo on an amount: percent (rounded half-even) or fixed, capped at the amount. */
export function promoDiscount(amountPaisa: number, promo: Promo | null | undefined): number {
  assertPaisa(amountPaisa);
  if (!promo) return 0;
  const pct = promo.percentOff ?? null;
  const fixed = promo.amountOffPaisa ?? null;
  if ((pct === null) === (fixed === null))
    throw new RangeError("A promo needs exactly one of percentOff or amountOffPaisa");
  if (pct !== null) {
    if (!(pct > 0 && pct <= 100)) throw new RangeError(`percentOff must be 1–100, got ${String(pct)}`);
    return Math.min(amountPaisa, applyPercent(amountPaisa, pct));
  }
  checkInt(fixed ?? 0, "amountOffPaisa");
  return Math.min(amountPaisa, fixed ?? 0);
}

export function priceStay(input: PriceInput): PriceBreakdown {
  checkInt(input.rooms, "rooms");
  for (const n of input.nightlyPaisa) checkInt(n, "nightly price");
  const extraGuestsPaisa = input.extraGuestsPaisa ?? 0;
  checkInt(extraGuestsPaisa, "extra guest fees");
  if (input.serviceChargePercent < 0 || input.vatPercent < 0) throw new RangeError("Percentages can't be negative");

  const lines: LineItem[] = [];
  const roomsPaisa = input.nightlyPaisa.reduce((sum, n) => sum + n, 0) * input.rooms;
  if (input.nightlyPaisa.length > 0) {
    const nights = input.nightlyPaisa.length;
    lines.push({
      kind: "rooms",
      label: `${String(input.rooms)} room${input.rooms === 1 ? "" : "s"} × ${String(nights)} night${nights === 1 ? "" : "s"}`,
      amountPaisa: roomsPaisa,
    });
  }
  if (extraGuestsPaisa > 0) lines.push({ kind: "extraGuests", label: "Extra guests", amountPaisa: extraGuestsPaisa });

  // Promo applies to the stay (rooms + extras), not to add-ons or taxes.
  const discountPaisa = promoDiscount(roomsPaisa + extraGuestsPaisa, input.promo);
  if (discountPaisa > 0) lines.push({ kind: "promo", label: "Promo code", amountPaisa: -discountPaisa });

  let addOnsPaisa = 0;
  for (const a of input.addOns ?? []) {
    checkInt(a.unitPaisa, "add-on price");
    checkInt(a.qty, "add-on quantity");
    if (a.qty === 0) continue;
    const amount = a.unitPaisa * a.qty;
    addOnsPaisa += amount;
    lines.push({ kind: "addOn", label: a.qty > 1 ? `${a.label} × ${String(a.qty)}` : a.label, amountPaisa: amount });
  }

  const subtotalPaisa = roomsPaisa + extraGuestsPaisa - discountPaisa + addOnsPaisa;
  const serviceChargePaisa = applyPercent(subtotalPaisa, input.serviceChargePercent);
  if (serviceChargePaisa > 0) {
    lines.push({
      kind: "serviceCharge",
      label: `Service charge ${String(input.serviceChargePercent)}%`,
      amountPaisa: serviceChargePaisa,
    });
  }
  const vatPaisa = applyPercent(subtotalPaisa + serviceChargePaisa, input.vatPercent);
  if (vatPaisa > 0) lines.push({ kind: "vat", label: `VAT ${String(input.vatPercent)}%`, amountPaisa: vatPaisa });

  const grossPaisa = subtotalPaisa + serviceChargePaisa + vatPaisa;
  const available = input.voucherPaisa ?? 0;
  checkInt(available, "voucher balance");
  const voucherPaisa = Math.min(available, grossPaisa);
  if (voucherPaisa > 0) lines.push({ kind: "voucher", label: "Gift voucher", amountPaisa: -voucherPaisa });

  return {
    lines,
    roomsPaisa,
    discountPaisa,
    addOnsPaisa,
    subtotalPaisa,
    serviceChargePaisa,
    vatPaisa,
    voucherPaisa,
    totalPaisa: grossPaisa - voucherPaisa,
  };
}

/** Nightly price for one room: the plan's override for that date, else the room type's base rate. */
export function nightlyPrices(
  dates: string[],
  baseRatePaisa: number,
  overrides: ReadonlyMap<string, { pricePaisa: number | null; closed: boolean }>,
): { prices: number[]; closedDates: string[] } {
  checkInt(baseRatePaisa, "base rate");
  const prices: number[] = [];
  const closedDates: string[] = [];
  for (const d of dates) {
    const o = overrides.get(d);
    if (o?.closed) closedDates.push(d);
    prices.push(o?.pricePaisa ?? baseRatePaisa);
  }
  return { prices, closedDates };
}
