import request from "supertest";
import type { Role } from "../../src/generated/prisma/enums";
import { createApp } from "../../src/app";
import { parseEnv, type Env } from "../../src/config/env";
import { memoryCache } from "../../src/lib/cache";
import type { AppContext } from "../../src/lib/context";
import { argon2Hasher } from "../../src/lib/password";
import { getPrisma } from "../../src/lib/prisma";
import { recordingRevalidator } from "../../src/lib/revalidate";
import { memoryMailQueue } from "../../src/mail/mail";

export const PASSWORD = "correct horse battery staple";

/** Fresh app + context per test: memory cache, recorded emails and revalidations, real Postgres. */
export function makeTestApp(envOverrides: Partial<Record<keyof Env, string>> = {}, now?: () => Date) {
  const env = parseEnv({ ...process.env, ...envOverrides });
  const mail = memoryMailQueue();
  const revalidate = recordingRevalidator();
  const ctx: AppContext = {
    env,
    prisma: getPrisma(env.DATABASE_URL),
    cache: memoryCache(),
    mail,
    hasher: argon2Hasher(env.ARGON2_MEMORY_KIB),
    revalidate,
    now: now ?? (() => new Date()),
  };
  const app = createApp(ctx, {
    version: "test-sha",
    checkDb: async () => {
      await ctx.prisma.$queryRaw`SELECT 1`;
    },
    checkRedis: () => Promise.resolve(),
  });
  return { app, ctx, mail, revalidate };
}

/** Empty every table (except the migrations ledger) — each test starts clean. */
export async function resetDb(ctx: AppContext): Promise<void> {
  const rows = await ctx.prisma.$queryRaw<{ tablename: string }[]>`
    SELECT tablename FROM pg_tables WHERE schemaname = 'public' AND tablename <> '_prisma_migrations'`;
  if (rows.length === 0) return;
  const list = rows.map((r) => `"public"."${r.tablename}"`).join(", ");
  await ctx.prisma.$executeRawUnsafe(`TRUNCATE TABLE ${list} RESTART IDENTITY CASCADE`);
}

export async function createStaff(ctx: AppContext, role: Role, email = `${role.toLowerCase()}@yolmohotel.test`) {
  return ctx.prisma.user.create({
    data: { email, name: `${role} Person`, role, passwordHash: await ctx.hasher.hash(PASSWORD) },
  });
}

/** Signed-in supertest agent (cookies kept) + the CSRF header value for mutations. */
export async function signIn(app: Parameters<typeof request.agent>[0], email: string, password = PASSWORD) {
  const agent = request.agent(app);
  const res = await agent.post("/v1/auth/login").send({ email, password });
  if (res.status !== 200) throw new Error(`sign-in failed: ${String(res.status)} ${JSON.stringify(res.body)}`);
  const cookies = ([] as string[]).concat(res.headers["set-cookie"] ?? []);
  const csrf =
    cookies
      .find((c) => c.startsWith("ylm_test_csrf="))
      ?.split(";")[0]
      ?.split("=")[1] ?? "";
  return { agent, csrf, res };
}

/** Sign in as a freshly created staff member of this role. */
export async function asRole(ctx: AppContext, app: Parameters<typeof request.agent>[0], role: Role) {
  const user = await createStaff(ctx, role);
  return { user, ...(await signIn(app, user.email)) };
}

/* Typed views of JSON responses (supertest types `res.body` as any; tests stay type-safe instead). */
interface Res {
  body: unknown;
}
/** Body as unknown: assert the shape you expect at the call site (`json(res) as { user: â€¦ }`). */
export const json = (res: Res): unknown => res.body;
/** Flat body (ids, slugs, statuses). */
export const body = (res: Res) => res.body as Record<string, string>;
/** `data` array of a list/page response, flat rows. */
export const rows = (res: Res) => (res.body as { data: Record<string, string>[] }).data;
export const nextCursor = (res: Res): string | null => (res.body as { nextCursor: string | null }).nextCursor;
/** The error contract: { error: { code, message, requestId, details? } }. */
export const err = (res: Res) =>
  (
    res.body as {
      error: { code: string; message: string; requestId: string; details: { path: string; message: string }[] };
    }
  ).error;
