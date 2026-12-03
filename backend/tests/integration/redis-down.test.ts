import request from "supertest";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { createApp } from "../../src/app";
import { buildContext } from "../../src/bootstrap";
import { parseEnv } from "../../src/config/env";
import type { AppContext } from "../../src/lib/context";
import { disconnectRedis } from "../../src/lib/redis";
import { resetDb } from "../helpers/app";

/*
 * CICD_TESTING §3: "Redis down → app degrades (no cache) but works."
 * The REAL production wiring (buildContext: Redis cache, Redis rate limits, BullMQ mail) pointed at a port where
 * nothing listens. Every guest-facing call must answer quickly — never hang until Nginx times out.
 */

const FAST_MS = 5_000;
let ctx: AppContext & { mail: { close?: () => Promise<void> } };
let app: ReturnType<typeof createApp>;

beforeAll(async () => {
  const env = parseEnv({ ...process.env, REDIS_URL: "redis://127.0.0.1:1", RATE_LIMIT_PER_MIN: "10000" });
  ctx = { ...buildContext(env), now: () => new Date("2026-03-15T04:15:00Z") };
  app = createApp(ctx, {
    version: "test-sha",
    checkDb: async () => {
      await ctx.prisma.$queryRaw`SELECT 1`;
    },
    checkRedis: () => Promise.reject(new Error("Redis down")),
  });
  await resetDb(ctx);
});

afterAll(async () => {
  await ctx.mail.close?.();
  disconnectRedis();
});

const timed = async (fn: () => Promise<request.Response>) => {
  const started = Date.now();
  const res = await fn();
  return { res, ms: Date.now() - started };
};

describe("with Redis down", () => {
  it("serves cached public reads from the database (rate limiter and cache both fail open)", async () => {
    for (let i = 0; i < 2; i++) {
      const { res, ms } = await timed(() => request(app).get("/v1/rooms"));
      expect(res.status).toBe(200);
      expect(ms).toBeLessThan(FAST_MS);
    }
  }, 30_000);

  it("accepts an event enquiry promptly and stores it, even though its emails can't be queued", async () => {
    const { res, ms } = await timed(() =>
      request(app).post("/v1/events/inquiries").send({
        type: "WEDDING",
        date: "2026-11-20",
        guests: 80,
        name: "Asha Rai",
        email: "asha@example.com",
        phone: "+977 9800000000",
        message: "A garden ceremony for about eighty guests.",
        locale: "en",
      }),
    );
    expect(ms).toBeLessThan(FAST_MS);
    expect(res.status).toBe(202);
    expect(await ctx.prisma.eventInquiry.count()).toBe(1);
  }, 30_000);

  it("reports not-ready so monitoring alerts, while liveness stays ok", async () => {
    expect((await request(app).get("/v1/readyz")).status).toBe(503);
    expect((await request(app).get("/v1/healthz")).status).toBe(200);
  });
});
