import NepaliDate from "nepali-date-converter";

/* Staff-facing formatting: NPR, Nepal time, optional Bikram Sambat beside AD (yolmo-admin-dashboard). */

const TZ = "Asia/Kathmandu";

export function npr(paisa: number): string {
  const sign = paisa < 0 ? "−" : "";
  const abs = Math.abs(paisa);
  const rupees = new Intl.NumberFormat("en-US", {
    minimumFractionDigits: abs % 100 === 0 ? 0 : 2,
    maximumFractionDigits: 2,
  }).format(abs / 100);
  return `${sign}NPR ${rupees}`;
}

/** "12,500.50" / "12500" → paisa; null when not a valid amount. */
export function rupeesToPaisa(input: string): number | null {
  const s = input.replace(/,/g, "").trim();
  if (!/^\d+(\.\d{1,2})?$/.test(s)) return null;
  const [whole = "0", frac = ""] = s.split(".");
  return Number(whole) * 100 + Number(frac.padEnd(2, "0"));
}

export function paisaToRupeesInput(paisa: number | null | undefined): string {
  if (paisa === null || paisa === undefined) return "";
  return paisa % 100 === 0 ? String(paisa / 100) : (paisa / 100).toFixed(2);
}

const fmt = (opts: Intl.DateTimeFormatOptions) => new Intl.DateTimeFormat("en-GB", { timeZone: TZ, ...opts });

/** "Sun 15 Mar 2026" for an ISO date (YYYY-MM-DD) or a timestamp. */
export function day(iso: string | Date): string {
  const d = typeof iso === "string" && iso.length === 10 ? new Date(`${iso}T12:00:00+05:45`) : new Date(iso);
  return fmt({ weekday: "short", day: "numeric", month: "short", year: "numeric" }).format(d);
}

export function dayShort(iso: string): string {
  return fmt({ weekday: "short", day: "numeric", month: "short" }).format(new Date(`${iso}T12:00:00+05:45`));
}

/** "15 Mar 2026, 10:00" in Nepal time. */
export function dateTime(ts: string | Date): string {
  return fmt({ day: "numeric", month: "short", year: "numeric", hour: "2-digit", minute: "2-digit" }).format(
    new Date(ts),
  );
}

export function time(ts: string | Date): string {
  return fmt({ hour: "2-digit", minute: "2-digit" }).format(new Date(ts));
}

/** BS date for staff who plan in Bikram Sambat, e.g. "Chaitra 1, 2082". */
export function bs(iso: string): string {
  const [y = 0, m = 1, d = 1] = iso.split("-").map(Number);
  return new NepaliDate(new Date(y, m - 1, d)).format("MMMM D, YYYY", "en");
}

/** Today in Nepal as YYYY-MM-DD. */
export function todayNepal(now = new Date()): string {
  return new Date(now.getTime() + (5 * 60 + 45) * 60_000).toISOString().slice(0, 10);
}

export function addDays(iso: string, n: number): string {
  return new Date(Date.parse(`${iso}T00:00:00Z`) + n * 86_400_000).toISOString().slice(0, 10);
}

export const STATUS_LABEL: Record<string, string> = {
  HOLD: "Held (unpaid)",
  PENDING_PAYMENT: "Awaiting payment",
  CONFIRMED: "Confirmed",
  CHECKED_IN: "In house",
  CHECKED_OUT: "Checked out",
  CANCELLED: "Cancelled",
  NO_SHOW: "No-show",
  EXPIRED: "Expired",
  NEEDS_ATTENTION: "Needs attention",
};
