import { TZDate } from "@date-fns/tz";
import { addDays, format } from "date-fns";
import { z } from "zod";

export const HOTEL_TZ = "Asia/Kathmandu";

/** "YYYY-MM-DD" for the current calendar day in Ilam (UTC+5:45), whatever the server's timezone. */
export function todayInNepal(now: Date): string {
  return format(new TZDate(now, HOTEL_TZ), "yyyy-MM-dd");
}

export function addDaysIso(isoDate: string, days: number): string {
  return format(addDays(new Date(`${isoDate}T00:00:00Z`), days), "yyyy-MM-dd");
}

/** Calendar date as stored in @db.Date columns (midnight UTC of that date). */
export function dateOnly(iso: string): Date {
  return new Date(`${iso}T00:00:00Z`);
}

export function isoOf(date: Date): string {
  return date.toISOString().slice(0, 10);
}

export const isoDateSchema = z.iso.date();
