import request from "supertest";
import { beforeAll, describe, expect, it } from "vitest";
import { asRole, body, err, json, makeTestApp, resetDb } from "../helpers/app";

/*
 * Driven by the generated OpenAPI document: EVERY endpoint marked as staff-only must refuse
 * anonymous callers, and every staff mutation must demand the CSRF header. A new endpoint can't
 * ship unprotected without failing here.
 */

let t: ReturnType<typeof makeTestApp>;
interface Doc {
  components: { schemas: Record<string, unknown>; securitySchemes: Record<string, unknown> };
  paths: Record<string, { get?: unknown }>;
}
interface Op {
  method: string;
  path: string;
  secured: boolean;
}
let ops: Op[] = [];

const concrete = (path: string) =>
  path.replace(/\{[^}]+\}/g, (m) => (m === "{key}" ? "hotel" : m === "{page}" ? "home" : "x1"));

beforeAll(async () => {
  t = makeTestApp();
  await resetDb(t.ctx);
  const doc = await request(t.app).get("/v1/docs");
  const paths = (json(doc) as { paths: Record<string, Record<string, { security?: unknown[] }>> }).paths;
  ops = Object.entries(paths).flatMap(([path, methods]) =>
    Object.entries(methods).map(([method, op]) => ({ method, path, secured: Array.isArray(op.security) })),
  );
});

describe("OpenAPI-driven access control", () => {
  it("documents a healthy number of endpoints", () => {
    expect(ops.length).toBeGreaterThan(50);
    expect(ops.filter((o) => o.secured).length).toBeGreaterThan(35);
  });

  it("every staff endpoint rejects anonymous callers with 401", async () => {
    const failures: string[] = [];
    for (const op of ops.filter((o) => o.secured)) {
      const res = await request(t.app)[op.method as "get"](concrete(op.path)).send({});
      if (res.status !== 401) failures.push(`${op.method.toUpperCase()} ${op.path} → ${String(res.status)}`);
    }
    expect(failures).toEqual([]);
  });

  it("every staff mutation rejects a signed-in owner without the CSRF header", async () => {
    const { agent } = await asRole(t.ctx, t.app, "OWNER");
    const failures: string[] = [];
    for (const op of ops.filter((o) => o.secured && o.method !== "get")) {
      const res = await agent[op.method as "post"](concrete(op.path)).send({});
      if (res.status !== 403 || err(res).code !== "CSRF_FAILED") {
        failures.push(`${op.method.toUpperCase()} ${op.path} → ${String(res.status)} ${err(res).code}`);
      }
    }
    expect(failures).toEqual([]);
  });

  it("front desk is forbidden from content, rooms, users and settings", async () => {
    const { agent, csrf } = await asRole(t.ctx, t.app, "FRONT_DESK");
    for (const [method, path] of [
      ["get", "/v1/admin/users"],
      ["get", "/v1/admin/settings"],
      ["get", "/v1/admin/room-types"],
      ["post", "/v1/admin/faqs"],
      ["get", "/v1/admin/audit"],
      ["get", "/v1/admin/media"],
    ] as const) {
      const res = await agent[method](path).set("x-csrf-token", csrf).send({});
      expect(res.status, `${method} ${path}`).toBe(403);
      expect(err(res).code).toBe("FORBIDDEN");
    }
  });

  it("content editors can't manage staff or settings, but can edit content", async () => {
    const { agent, csrf } = await asRole(t.ctx, t.app, "CONTENT_EDITOR");
    expect((await agent.get("/v1/admin/users")).status).toBe(403);
    expect((await agent.put("/v1/admin/settings/tax").set("x-csrf-token", csrf).send({ value: {} })).status).toBe(403);
    expect((await agent.get("/v1/admin/faqs")).status).toBe(200);
  });
});

describe("GET /v1/docs", () => {
  it("serves OpenAPI 3.1 with the error schema and cookie auth", async () => {
    const res = await request(t.app).get("/v1/docs");
    expect(res.status).toBe(200);
    expect(body(res).openapi).toBe("3.1.0");
    expect((json(res) as Doc).components.schemas.Error).toBeDefined();
    expect((json(res) as Doc).components.securitySchemes.cookieAuth).toBeDefined();
    expect((json(res) as Doc).paths["/v1/rooms/{slug}"]?.get).toBeDefined();
  });

  it("is staff-only in production", async () => {
    const prod = makeTestApp({
      NODE_ENV: "production",
      REDIS_URL: "redis://localhost:6399",
      SMTP_URL: "smtp://localhost:1025",
    });
    expect((await request(prod.app).get("/v1/docs")).status).toBe(401);
  });
});

describe("database", () => {
  it("is UTF-8 so Nepali text round-trips (Windows defaults to WIN1252)", async () => {
    const [row] = await t.ctx.prisma.$queryRaw<{ server_encoding: string }[]>`SHOW server_encoding`;
    expect(row?.server_encoding).toBe("UTF8");
    const faq = await t.ctx.prisma.faq.create({
      data: { question: { en: "q", ne: "योल्मो होटल" }, answer: { en: "a" }, category: "stay" },
    });
    const back = await t.ctx.prisma.faq.findUniqueOrThrow({ where: { id: faq.id } });
    expect((back.question as { ne: string }).ne).toBe("योल्मो होटल");
  });
});
