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
  const rupees = paisa / 100;
  const fractionDigits = paisa % 100 === 0 ? 0 : 2;
  if (locale === "ne") {
    const n = new Intl.NumberFormat("ne-NP", {
      minimumFractionDigits: fractionDigits,
      maximumFractionDigits: fractionDigits,
    }).format(rupees);
    return `रु ${n}`;
  }
  const n = new Intl.NumberFormat("en-US", {
    minimumFractionDigits: fractionDigits,
    maximumFractionDigits: fractionDigits,
  }).format(rupees);
  return `NPR ${n}`;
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
