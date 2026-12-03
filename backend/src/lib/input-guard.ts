import type { NextFunction, Request, Response } from "express";
import { AppError, ErrorCode } from "./errors";

const NUL = "\u0000";

/** True if `value` (string, array or plain object, any depth) contains a NUL character in a key or string. */
export function containsNul(value: unknown, depth = 0): boolean {
  if (typeof value === "string") return value.includes(NUL);
  if (depth > 32 || value === null || typeof value !== "object") return false;
  if (Array.isArray(value)) return value.some((v) => containsNul(v, depth + 1));
  return Object.entries(value).some(([k, v]) => k.includes(NUL) || containsNul(v, depth + 1));
}

/**
 * Refuses any request carrying a NUL character (body, query, cookies or URL) with the normal 400 contract.
 * It is valid JSON and valid in a URL, but PostgreSQL text columns reject it, so without this guard it surfaced as a
 * 500 from deep inside a query (QA_REPORT bug #4). No real guest input contains it.
 */
export function rejectNulBytes(req: Request, _res: Response, next: NextFunction): void {
  const inUrl = req.originalUrl.includes("%00") || req.originalUrl.includes(NUL);
  if (inUrl || containsNul(req.body) || containsNul(req.query) || containsNul(req.cookies)) {
    next(new AppError(ErrorCode.VALIDATION_FAILED, 400, "Some fields contain characters we can't accept."));
    return;
  }
  next();
}
