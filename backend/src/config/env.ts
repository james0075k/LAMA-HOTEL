import { z } from "zod";

const csv = z
  .string()
  .default("")
  .transform((s) =>
    s
      .split(",")
      .map((v) => v.trim())
      .filter(Boolean),
  );

const optional = z
  .string()
  .optional()
  .transform((v) => (v === "" ? undefined : v));

export const envSchema = z
  .object({
    NODE_ENV: z.enum(["development", "test", "production"]).default("development"),
    PORT: z.coerce.number().int().min(1).max(65535).default(4000),
    LOG_LEVEL: z.enum(["fatal", "error", "warn", "info", "debug", "trace", "silent"]).default("info"),
    DATABASE_URL: z.string().regex(/^postgres(ql)?:\/\//, "must be a postgresql:// URL"),
    /** Optional outside production: without it the API uses in-memory cache/rate limits and sends mail inline. */
    REDIS_URL: optional.pipe(
      z
        .string()
        .regex(/^rediss?:\/\//, "must be a redis:// URL")
        .optional(),
    ),
    FRONTEND_URL: z.url(),
    CORS_ORIGINS: csv,
    REVALIDATE_TARGETS: csv,
    COOKIE_PREFIX: z
      .string()
      .regex(/^[a-z0-9_]+$/)
      .default("ylm_local"),
    COOKIE_DOMAIN: optional,
    RELEASE_SHA: z.string().default("dev"),
    JWT_ACCESS_SECRET: z.string().min(32),
    JWT_REFRESH_SECRET: z.string().min(32),
    /** base64 of 32 random bytes — encrypts TOTP secrets at rest. `openssl rand -base64 32` */
    TOTP_ENC_KEY: z
      .string()
      .refine((v) => Buffer.from(v, "base64").length === 32, "must be base64 of exactly 32 bytes"),
    REVALIDATE_SECRET: optional,
    SENTRY_DSN: optional,
    /** Requests per IP per minute on /v1. */
    RATE_LIMIT_PER_MIN: z.coerce.number().int().positive().default(300),
    /** Public form submissions (enquiries, table requests, newsletter) per IP per hour. Raise only for E2E stacks. */
    FORM_RATE_LIMIT_PER_HOUR: z.coerce.number().int().positive().default(10),
    /** Failed logins per IP per 15 minutes (ARCHITECTURE §7). */
    LOGIN_RATE_LIMIT: z.coerce.number().int().positive().default(5),
    /** argon2id memory cost (KiB). OWASP minimum 19 MiB; tests may lower it for speed. */
    ARGON2_MEMORY_KIB: z.coerce.number().int().min(1024).default(19_456),
    /** smtp://user:pass@host:port — Mailpit locally (smtp://localhost:1025), Resend SMTP in production. */
    SMTP_URL: optional,
    MAIL_FROM: z.string().default("Yolmo Hotel <stay@yolmohotel.com>"),
    /** Where new enquiries/reservations are announced. */
    STAFF_NOTIFY_EMAIL: optional.pipe(z.email().optional()),
    /** cloudinary://api_key:api_secret@cloud_name — signed admin uploads only. */
    CLOUDINARY_URL: optional.pipe(
      z
        .string()
        .regex(/^cloudinary:\/\/[^:]+:[^@]+@.+$/, "must look like cloudinary://key:secret@cloud")
        .optional(),
    ),
  })
  .superRefine((env, ctx) => {
    if (env.NODE_ENV !== "production") return;
    if (!env.REDIS_URL) ctx.addIssue({ code: "custom", path: ["REDIS_URL"], message: "required in production" });
    if (!env.SMTP_URL) ctx.addIssue({ code: "custom", path: ["SMTP_URL"], message: "required in production" });
  });

export type Env = z.infer<typeof envSchema>;

/** Parse env or throw a readable error. The app refuses to boot with an invalid environment. */
export function parseEnv(source: Record<string, string | undefined>): Env {
  const result = envSchema.safeParse(source);
  if (!result.success) {
    throw new Error(`Invalid environment:\n${z.prettifyError(result.error)}`);
  }
  return result.data;
}
