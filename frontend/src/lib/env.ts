import { z } from "zod";

/** local | preview (Vercel) | staging | production. Only production is indexable. */
export const appEnvSchema = z.enum(["local", "preview", "staging", "production"]);
export type AppEnv = z.infer<typeof appEnvSchema>;

const emptyToUndefined = z
  .string()
  .optional()
  .transform((v) => (v === "" ? undefined : v));

/** Public values are inlined at build time, so they must be read with literal `process.env.X` access. */
export const publicEnvSchema = z.object({
  NEXT_PUBLIC_ENV: appEnvSchema.default("local"),
  NEXT_PUBLIC_SITE_URL: z.url().default("http://localhost:3000"),
  NEXT_PUBLIC_RELEASE: z.string().default("dev"),
  /** "true" once a native speaker has reviewed the Nepali copy; until then /ne pages are noindex. */
  NEXT_PUBLIC_NE_INDEXABLE: z.enum(["true", "false"]).default("false"),
});

export const serverEnvSchema = z.object({
  API_INTERNAL_URL: z.url().default("http://localhost:4000/v1"),
  /** Vercel preview / local dev only: proxy browser /v1/* to this origin. Empty on Hostinger (Nginx routes /v1). */
  API_PROXY_TARGET: emptyToUndefined.pipe(z.url().optional()),
  /** "user:pass" — basic auth for the Vercel preview. Empty = off (Nginx handles staging). */
  PREVIEW_BASIC_AUTH: emptyToUndefined.pipe(
    z
      .string()
      .regex(/^[^:]+:.+$/, 'must look like "user:pass"')
      .optional(),
  ),
  /** Hostinger only: shared ISR cache across PM2 instances. */
  REDIS_URL: emptyToUndefined.pipe(
    z
      .string()
      .regex(/^rediss?:\/\//)
      .optional(),
  ),
  REVALIDATE_SECRET: emptyToUndefined,
});

export type PublicEnv = z.infer<typeof publicEnvSchema>;
export type ServerEnv = z.infer<typeof serverEnvSchema>;

export function parsePublicEnv(source: Record<string, string | undefined>): PublicEnv {
  const r = publicEnvSchema.safeParse(source);
  if (!r.success) throw new Error(`Invalid public env:\n${z.prettifyError(r.error)}`);
  return r.data;
}

export function parseServerEnv(source: Record<string, string | undefined>): ServerEnv {
  const r = serverEnvSchema.safeParse(source);
  if (!r.success) throw new Error(`Invalid server env:\n${z.prettifyError(r.error)}`);
  return r.data;
}

export const publicEnv: PublicEnv = parsePublicEnv({
  NEXT_PUBLIC_ENV: process.env.NEXT_PUBLIC_ENV,
  NEXT_PUBLIC_SITE_URL: process.env.NEXT_PUBLIC_SITE_URL,
  NEXT_PUBLIC_RELEASE: process.env.NEXT_PUBLIC_RELEASE,
  NEXT_PUBLIC_NE_INDEXABLE:
    process.env.NEXT_PUBLIC_NE_INDEXABLE === "" ? undefined : process.env.NEXT_PUBLIC_NE_INDEXABLE,
});

/** preview and staging must never be indexed and show the "not the live site" banner. */
export function isNonPublicEnv(env: AppEnv): boolean {
  return env === "preview" || env === "staging";
}
