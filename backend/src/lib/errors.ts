import { z } from "zod";

/** Every error code the API can return. Add new codes here, never inline strings. */
export const ErrorCode = {
  BAD_REQUEST: "BAD_REQUEST",
  VALIDATION_FAILED: "VALIDATION_FAILED",
  UNAUTHENTICATED: "UNAUTHENTICATED",
  INVALID_CREDENTIALS: "INVALID_CREDENTIALS",
  TOTP_REQUIRED: "TOTP_REQUIRED",
  TOTP_INVALID: "TOTP_INVALID",
  CSRF_FAILED: "CSRF_FAILED",
  FORBIDDEN: "FORBIDDEN",
  NOT_FOUND: "NOT_FOUND",
  CONFLICT: "CONFLICT",
  /** Booking engine (ARCHITECTURE §5). */
  ROOM_UNAVAILABLE: "ROOM_UNAVAILABLE",
  SLOT_FULL: "SLOT_FULL",
  HOLD_EXPIRED: "HOLD_EXPIRED",
  PROMO_INVALID: "PROMO_INVALID",
  PAYMENT_UNAVAILABLE: "PAYMENT_UNAVAILABLE",
  NOT_CANCELLABLE: "NOT_CANCELLABLE",
  PAYLOAD_TOO_LARGE: "PAYLOAD_TOO_LARGE",
  RATE_LIMITED: "RATE_LIMITED",
  SERVICE_UNAVAILABLE: "SERVICE_UNAVAILABLE",
  INTERNAL: "INTERNAL",
} as const;
export type ErrorCode = (typeof ErrorCode)[keyof typeof ErrorCode];

export class AppError extends Error {
  constructor(
    public readonly code: ErrorCode,
    public readonly status: number,
    message: string,
    public readonly details?: unknown,
  ) {
    super(message);
    this.name = "AppError";
  }
}

export const notFound = (what: string) => new AppError(ErrorCode.NOT_FOUND, 404, `${what} not found.`);
export const conflict = (message: string) => new AppError(ErrorCode.CONFLICT, 409, message);

export interface ErrorBody {
  error: { code: ErrorCode; message: string; requestId: string; details?: unknown };
}

export const errorBodySchema = z
  .object({
    error: z.object({
      code: z.enum(Object.values(ErrorCode) as [ErrorCode, ...ErrorCode[]]),
      message: z.string(),
      requestId: z.string(),
      details: z.unknown().optional(),
    }),
  })
  .meta({ id: "Error" });

export function errorBody(code: ErrorCode, message: string, requestId: string, details?: unknown): ErrorBody {
  return { error: { code, message, requestId, ...(details === undefined ? {} : { details }) } };
}

/** pino-http always sets a string id (see middleware/request-id.ts); guard anyway for type safety. */
export function requestIdOf(req: { id?: unknown }): string {
  return typeof req.id === "string" ? req.id : "unknown";
}

/** Prisma unique-constraint violation (P2002) without importing Prisma runtime types everywhere. */
export function isUniqueViolation(err: unknown): boolean {
  return typeof err === "object" && err !== null && "code" in err && err.code === "P2002";
}
export function isNotFoundError(err: unknown): boolean {
  return typeof err === "object" && err !== null && "code" in err && err.code === "P2025";
}
