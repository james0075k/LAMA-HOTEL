import NepaliDate from "nepali-date-converter";

/** The ONE place AD ↔ BS (Bikram Sambat) conversion happens (ARCHITECTURE conventions). */

export interface BsDate {
  year: number;
  /** 1–12 (Baisakh = 1) */
  month: number;
  day: number;
}

/** Calendar date in Asia/Kathmandu → BS. Uses the local Y/M/D of `date` (pass a date-only value). */
export function toBS(date: Date): BsDate {
  const nd = new NepaliDate(date);
  const bs = nd.getBS();
  return { year: bs.year, month: bs.month + 1, day: bs.date };
}

/** e.g. "Baisakh 1, 2083" (en) or "बैशाख १, २०८३" (ne). */
export function formatBS(date: Date, locale: "en" | "ne" = "en"): string {
  const nd = new NepaliDate(date);
  return locale === "ne" ? nd.format("MMMM D, YYYY", "np") : nd.format("MMMM D, YYYY", "en");
}

/** Day-of-month only, for calendar cells ("1" / "१"). */
export function bsDay(date: Date, locale: "en" | "ne" = "en"): string {
  const nd = new NepaliDate(date);
  return locale === "ne" ? nd.format("D", "np") : String(nd.getBS().date);
}

/** Month + year for calendar captions, e.g. "Chaitra–Baisakh 2082/83" is built by the caller from these. */
export function bsMonthYear(date: Date, locale: "en" | "ne" = "en"): string {
  const nd = new NepaliDate(date);
  return locale === "ne" ? nd.format("MMMM YYYY", "np") : nd.format("MMMM YYYY", "en");
}

/** Number of nights in [checkIn, checkOut). */
export function nightsBetween(checkIn: Date, checkOut: Date): number {
  const a = Date.UTC(checkIn.getFullYear(), checkIn.getMonth(), checkIn.getDate());
  const b = Date.UTC(checkOut.getFullYear(), checkOut.getMonth(), checkOut.getDate());
  return Math.round((b - a) / 86_400_000);
}
