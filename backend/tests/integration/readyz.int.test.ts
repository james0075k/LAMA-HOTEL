// Runs against real Postgres + Redis (CI service containers, or `pnpm db:up` locally with INTEGRATION=1).
import request from "supertest";
import type { Redis } from "ioredis";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import type { PrismaClient } from "../../src/generated/prisma/client";
import { createApp } from "../../src/app";
import { parseEnv } from "../../src/config/env";
import { disconnectPrisma, getPrisma } from "../../src/lib/prisma";
import { disconnectRedis, getRedis } from "../../src/lib/redis";
import { dependencyChecks } from "../../src/modules/health/checks";

describe.runIf(process.env.INTEGRATION === "1")("readiness against real dependencies", () => {
  let prisma: PrismaClient;
  let redis: Redis;

  // Inside beforeAll: a skipped describe still runs its body during collection.
  beforeAll(() => {
    const env = parseEnv(process.env);
    prisma = getPrisma(env.DATABASE_URL);
    redis = getRedis(env.REDIS_URL);
  });

  afterAll(async () => {
    disconnectRedis();
    await disconnectPrisma();
  });

  it("reports db and redis ok", async () => {
    const app = createApp({
      corsOrigins: [],
      rateLimitPerMin: 1000,
      health: {
        version: "int-test",
        ...dependencyChecks(prisma, redis),
      },
    });
    const res = await request(app).get("/v1/readyz");
    expect(res.status).toBe(200);
    expect(res.body).toMatchObject({ checks: { db: "ok", redis: "ok" } });
  });

  it("has the User table from the migrations", async () => {
    await expect(prisma.user.count()).resolves.toBeGreaterThanOrEqual(0);
  });
});
