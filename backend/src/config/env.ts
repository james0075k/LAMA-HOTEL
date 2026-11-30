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

export const envSchema = z.object({
  NODE_ENV: z.enum(["development", "test", "production"]).default("development"),
  PORT: z.coerce.number().int().min(1).max(65535).default(4000),
  LOG_LEVEL: z.enum(["fatal", "error", "warn", "info", "debug", "trace", "silent"]).default("info"),
  DATABASE_URL: z.string().regex(/^postgres(ql)?:\/\//, "must be a postgresql:// URL"),
  REDIS_URL: z.string().regex(/^rediss?:\/\//, "must be a redis:// URL"),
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
  REVALIDATE_SECRET: optional,
  SENTRY_DSN: optional,
  /** Requests per IP per minute on /v1 (Redis-backed store arrives in Phase 3). */
  RATE_LIMIT_PER_MIN: z.coerce.number().int().positive().default(300),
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
