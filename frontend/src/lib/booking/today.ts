/** "YYYY-MM-DD" for the current calendar day in Ilam (UTC+5:45, no DST), whatever the server's timezone. */
export function todayInNepal(now: Date = new Date()): string {
  return new Date(now.getTime() + (5 * 60 + 45) * 60_000).toISOString().slice(0, 10);
}
