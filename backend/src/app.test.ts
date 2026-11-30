import request from "supertest";
import { describe, expect, it, vi } from "vitest";
import { makeTestApp } from "../tests/helpers/app";
import { createApp } from "./app";
import type { ErrorBody } from "./lib/errors";
import type { HealthDeps } from "./modules/health/routes";

const err = (res: { body: unknown }) => (res.body as ErrorBody).error;

function makeApp(overrides: Partial<HealthDeps> = {}, rateLimitPerMin = 1000) {
  const { ctx } = makeTestApp({ RATE_LIMIT_PER_MIN: String(rateLimitPerMin) });
  return createApp(ctx, {
    version: "abc123",
    checkDb: vi.fn().mockResolvedValue(undefined),
    checkRedis: vi.fn().mockResolvedValue(undefined),
    timeoutMs: 50,
    ...overrides,
  });
}

describe("GET /v1/healthz", () => {
  it("returns status and the release version", async () => {
    const res = await request(makeApp()).get("/v1/healthz");
    expect(res.status).toBe(200);
    expect(res.body).toEqual({ status: "ok", version: "abc123" });
    expect(res.headers["cache-control"]).toBe("no-store");
  });

  it("sets security headers and hides the framework", async () => {
    const res = await request(makeApp()).get("/v1/healthz");
    expect(res.headers["x-content-type-options"]).toBe("nosniff");
    expect(res.headers["x-powered-by"]).toBeUndefined();
  });

  it("echoes a safe upstream request id and replaces an unsafe one", async () => {
    const app = makeApp();
    const safe = await request(app).get("/v1/healthz").set("X-Request-Id", "nginx_abcdef123");
    expect(safe.headers["x-request-id"]).toBe("nginx_abcdef123");
    const unsafe = await request(app).get("/v1/healthz").set("X-Request-Id", "<script>");
    expect(unsafe.headers["x-request-id"]).toMatch(/^req_[a-f0-9]{32}$/);
  });
});

describe("GET /v1/readyz", () => {
  it("reports Redis as skipped (not a false ok) when it isn't configured", async () => {
    const res = await request(makeApp({ checkRedis: undefined })).get("/v1/readyz");
    expect(res.status).toBe(200);
    expect(res.body).toMatchObject({ checks: { db: "ok", redis: "skipped" } });
  });

  it("is 200 when DB and Redis respond", async () => {
    const res = await request(makeApp()).get("/v1/readyz");
    expect(res.status).toBe(200);
    expect(res.body).toEqual({ status: "ok", version: "abc123", checks: { db: "ok", redis: "ok" } });
  });

  it("is 503 with the error contract when the DB is down", async () => {
    const res = await request(makeApp({ checkDb: vi.fn().mockRejectedValue(new Error("ECONNREFUSED")) })).get(
      "/v1/readyz",
    );
    expect(res.status).toBe(503);
    expect(err(res)).toMatchObject({
      code: "SERVICE_UNAVAILABLE",
      details: { db: "fail", redis: "ok" },
    });
    expect(err(res).requestId).toEqual(expect.any(String));
  });

  it("is 503 when a dependency hangs past the timeout", async () => {
    const hang = () => new Promise<void>(() => undefined);
    const res = await request(makeApp({ checkRedis: hang })).get("/v1/readyz");
    expect(res.status).toBe(503);
    expect(err(res).details).toEqual({ db: "ok", redis: "fail" });
  });
});

describe("error contract", () => {
  it("404s unknown routes", async () => {
    const res = await request(makeApp()).get("/v1/nope");
    expect(res.status).toBe(404);
    expect(err(res).code).toBe("NOT_FOUND");
    expect(err(res).requestId).toBe(res.headers["x-request-id"]);
  });

  it("returns BAD_REQUEST for malformed JSON", async () => {
    const res = await request(makeApp()).post("/v1/anything").set("Content-Type", "application/json").send("{bad");
    expect(res.status).toBe(400);
    expect(err(res).code).toBe("BAD_REQUEST");
  });

  it("returns PAYLOAD_TOO_LARGE above 100kb", async () => {
    const res = await request(makeApp())
      .post("/v1/anything")
      .set("Content-Type", "application/json")
      .send(JSON.stringify({ x: "a".repeat(110_000) }));
    expect(res.status).toBe(413);
    expect(err(res).code).toBe("PAYLOAD_TOO_LARGE");
  });

  it("rate limits /v1 with the error contract (health probes exempt)", async () => {
    const app = makeApp({}, 2);
    await request(app).get("/v1/a");
    await request(app).get("/v1/a");
    const limited = await request(app).get("/v1/a");
    expect(limited.status).toBe(429);
    expect(err(limited).code).toBe("RATE_LIMITED");
    const health = await request(app).get("/v1/healthz");
    expect(health.status).toBe(200);
  });
});
