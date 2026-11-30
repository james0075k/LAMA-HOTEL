/** Money is integer paisa everywhere (CLAUDE.md rule 6). 1 NPR = 100 paisa. */

export function assertPaisa(value: number): void {
  if (!Number.isSafeInteger(value)) throw new RangeError(`Expected integer paisa, got ${String(value)}`);
}

/** Rupees (as entered by staff, e.g. "12500.50") → paisa, exact. */
export function toPaisa(rupees: number | string): number {
  const s = typeof rupees === "number" ? rupees.toFixed(2) : rupees.trim();
  const m = /^(-?)(\d+)(?:\.(\d{1,2}))?$/.exec(s);
  if (!m) throw new RangeError(`Not a rupee amount: ${s}`);
  const [, sign, whole = "0", frac = ""] = m;
  const paisa = Number(whole) * 100 + Number(frac.padEnd(2, "0"));
  return sign === "-" ? -paisa : paisa;
}

/** Round half to even (banker's rounding) — used once per pricing line (yolmo-booking-engine). */
export function roundHalfEven(value: number): number {
  const floor = Math.floor(value);
  const diff = value - floor;
  const EPS = 1e-9;
  if (diff > 0.5 + EPS) return floor + 1;
  if (diff < 0.5 - EPS) return floor;
  return floor % 2 === 0 ? floor : floor + 1;
}

/** percent of an amount in paisa, e.g. 13 % VAT; `percent` may have decimals (12.5). */
export function applyPercent(paisa: number, percent: number): number {
  assertPaisa(paisa);
  return roundHalfEven((paisa * percent) / 100);
}

export function formatNPR(paisa: number): string {
  assertPaisa(paisa);
  const fraction = paisa % 100 === 0 ? 0 : 2;
  return `NPR ${new Intl.NumberFormat("en-US", { minimumFractionDigits: fraction, maximumFractionDigits: fraction }).format(paisa / 100)}`;
}
