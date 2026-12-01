/** Money is stored and passed as integer paisa (CLAUDE.md rule 6). These helpers only format for display. */

export type DisplayCurrency = "NPR" | "INR" | "USD";

function assertPaisa(paisa: number): void {
  if (!Number.isSafeInteger(paisa))
    throw new RangeError(`Amount must be an integer number of paisa, got ${String(paisa)}`);
}

/**
 * "NPR 12,500" (en) · "रु १२,५००" (ne, Devanagari digits + Nepali/Indian lakh grouping).
 * Whole rupees drop the decimals; otherwise two decimals.
 */
export function formatNPR(paisa: number, locale: "en" | "ne" = "en"): string {
  assertPaisa(paisa);
  const negative = paisa < 0;
  const abs = Math.abs(paisa);
  const whole = String(Math.floor(abs / 100));
  const fraction = abs % 100 === 0 ? "" : `.${String(abs % 100).padStart(2, "0")}`;
  const sign = negative ? "-" : "";
  if (locale === "ne") {
    // Hand-rolled on purpose: Intl "ne-NP" output differs between Node and browsers (hydration mismatch).
    return `रु ${sign}${toDevanagari(groupLakh(whole) + fraction)}`;
  }
  return `NPR ${sign}${groupThousands(whole)}${fraction}`;
}

/** 1234567 → "1,234,567" */
function groupThousands(digits: string): string {
  return digits.replace(/\B(?=(\d{3})+(?!\d))/g, ",");
}

/** Nepali/Indian grouping: last three digits, then pairs — 1234567 → "12,34,567". */
function groupLakh(digits: string): string {
  if (digits.length <= 3) return digits;
  const last3 = digits.slice(-3);
  const rest = digits.slice(0, -3).replace(/\B(?=(\d{2})+(?!\d))/g, ",");
  return `${rest},${last3}`;
}

const DEVANAGARI = "०१२३४५६७८९";
function toDevanagari(s: string): string {
  return s.replace(/\d/g, (d) => DEVANAGARI[Number(d)] ?? d);
}

/**
 * Approximate foreign-currency estimate for display only ("≈ USD 94").
 * `ratePerNpr` = units of the foreign currency per 1 NPR (rates come from the API in Phase 5).
 * Rounded to whole units; never used for charging.
 */
export function formatEstimate(paisa: number, currency: Exclude<DisplayCurrency, "NPR">, ratePerNpr: number): string {
  assertPaisa(paisa);
  if (!(ratePerNpr > 0)) throw new RangeError("ratePerNpr must be positive");
  const value = Math.round((paisa / 100) * ratePerNpr);
  return `≈ ${currency} ${new Intl.NumberFormat("en-US").format(value)}`;
}
