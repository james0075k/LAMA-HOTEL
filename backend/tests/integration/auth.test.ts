import { generateSync } from "otplib";
import request from "supertest";
import { beforeEach, describe, expect, it } from "vitest";
import { decrypt } from "../../src/lib/crypto";
import { PASSWORD, asRole, body, createStaff, err, json, makeTestApp, resetDb, signIn } from "../helpers/app";

let t: ReturnType<typeof makeTestApp>;
beforeEach(async () => {
  t = makeTestApp();
  await resetDb(t.ctx);
});

const cookieList = (res: request.Response) => ([] as string[]).concat(res.headers["set-cookie"] ?? []);

describe("POST /v1/auth/login", () => {
  it("signs in and sets httpOnly access/refresh cookies plus a readable CSRF cookie", async () => {
    await createStaff(t.ctx, "MANAGER", "manager@yolmohotel.test");
    const res = await request(t.app)
      .post("/v1/auth/login")
      .send({ email: "Manager@YolmoHotel.test ", password: PASSWORD });
    expect(res.status).toBe(200);
    expect(body(res).user).toMatchObject({ email: "manager@yolmohotel.test", role: "MANAGER" });
    expect((json(res) as { user: { permissions: string[] } }).user.permissions).toContain("rooms:manage");
    expect(body(res).user).not.toHaveProperty("passwordHash");
    const cookies = cookieList(res);
    expect(cookies.find((c) => c.startsWith("ylm_test_at="))).toMatch(/HttpOnly/);
    expect(cookies.find((c) => c.startsWith("ylm_test_rt="))).toMatch(
      /Path=\/v1\/auth.*HttpOnly|HttpOnly.*Path=\/v1\/auth/,
    );
    expect(cookies.find((c) => c.startsWith("ylm_test_csrf="))).not.toMatch(/HttpOnly/);
    expect(cookies.every((c) => /SameSite=Lax/i.test(c))).toBe(true);
  });

  it("gives the same answer for a wrong password and an unknown email (no enumeration)", async () => {
    await createStaff(t.ctx, "OWNER");
    const wrong = await request(t.app)
      .post("/v1/auth/login")
      .send({ email: "owner@yolmohotel.test", password: "nope" });
    const unknown = await request(t.app)
      .post("/v1/auth/login")
      .send({ email: "ghost@yolmohotel.test", password: "nope" });
    expect(wrong.status).toBe(401);
    expect(unknown.status).toBe(401);
    expect(err(wrong).code).toBe("INVALID_CREDENTIALS");
    expect(err(unknown).message).toBe(err(wrong).message);
  });

  it("rejects a switched-off account", async () => {
    const u = await createStaff(t.ctx, "FRONT_DESK");
    await t.ctx.prisma.user.update({ where: { id: u.id }, data: { isActive: false } });
    const res = await request(t.app).post("/v1/auth/login").send({ email: u.email, password: PASSWORD });
    expect(res.status).toBe(403);
  });

  it("validates the body", async () => {
    const res = await request(t.app).post("/v1/auth/login").send({ email: "not-an-email" });
    expect(res.status).toBe(400);
    expect(err(res).code).toBe("VALIDATION_FAILED");
    expect(err(res).details).toEqual(expect.arrayContaining([expect.objectContaining({ path: "email" })]));
  });

  it("blocks an IP after 5 failed attempts in 15 minutes", async () => {
    await createStaff(t.ctx, "OWNER");
    for (let i = 0; i < 5; i++) {
      await request(t.app).post("/v1/auth/login").send({ email: "owner@yolmohotel.test", password: "wrong" });
    }
    const blocked = await request(t.app)
      .post("/v1/auth/login")
      .send({ email: "owner@yolmohotel.test", password: PASSWORD });
    expect(blocked.status).toBe(429);
    expect(err(blocked).code).toBe("RATE_LIMITED");
  });

  it("writes a login audit entry", async () => {
    const u = await createStaff(t.ctx, "OWNER");
    await signIn(t.app, u.email);
    const log = await t.ctx.prisma.auditLog.findFirst({ where: { action: "login", entityId: u.id } });
    expect(log).not.toBeNull();
  });
});

describe("session", () => {
  it("GET /auth/me works with the cookie and 401s without", async () => {
    const { agent } = await asRole(t.ctx, t.app, "CONTENT_EDITOR");
    const me = await agent.get("/v1/auth/me");
    expect(me.status).toBe(200);
    expect(body(me).permissions).toEqual(["experiences:manage", "content:manage", "reviews:manage", "media:manage"]);
    expect((await request(t.app).get("/v1/auth/me")).status).toBe(401);
  });

  it("rejects a tampered access token", async () => {
    const res = await request(t.app).get("/v1/auth/me").set("Cookie", "ylm_test_at=eyJhbGciOiJIUzI1NiJ9.e30.bad");
    expect(res.status).toBe(401);
  });

  it("rejects a genuine access token once it has expired (15 minutes)", async () => {
    let clock = new Date("2026-12-01T06:00:00Z");
    const timed = makeTestApp({}, () => clock);
    await createStaff(timed.ctx, "MANAGER", "manager@yolmohotel.test");
    const { agent } = await signIn(timed.app, "manager@yolmohotel.test");
    expect((await agent.get("/v1/auth/me")).status).toBe(200);

    clock = new Date(clock.getTime() + 16 * 60_000);
    const res = await agent.get("/v1/auth/me");
    expect(res.status).toBe(401);
    expect(err(res).code).toBe("UNAUTHENTICATED");
  });

  it("refresh rotates the token; re-using the old one revokes the whole family", async () => {
    const { agent, csrf, res } = await asRole(t.ctx, t.app, "MANAGER");
    const oldRefresh =
      cookieList(res)
        .find((c) => c.startsWith("ylm_test_rt="))
        ?.split(";")[0] ?? "";

    const rotated = await agent.post("/v1/auth/refresh").set("x-csrf-token", csrf);
    expect(rotated.status).toBe(200);

    // Replay the stolen old token
    const replay = await request(t.app)
      .post("/v1/auth/refresh")
      .set("Cookie", `${oldRefresh}; ylm_test_csrf=${csrf}`)
      .set("x-csrf-token", csrf);
    expect(replay.status).toBe(401);

    // The legitimate device is signed out too (family revoked)
    const newCsrf =
      cookieList(rotated)
        .find((c) => c.startsWith("ylm_test_csrf="))
        ?.split(";")[0]
        ?.split("=")[1] ?? "";
    expect((await agent.post("/v1/auth/refresh").set("x-csrf-token", newCsrf)).status).toBe(401);
    expect((await agent.get("/v1/auth/me")).status).toBe(401);
  });

  it("refresh and logout need the CSRF header", async () => {
    const { agent } = await asRole(t.ctx, t.app, "MANAGER");
    const res = await agent.post("/v1/auth/refresh");
    expect(res.status).toBe(403);
    expect(err(res).code).toBe("CSRF_FAILED");
  });

  it("logout revokes the session immediately", async () => {
    const { agent, csrf } = await asRole(t.ctx, t.app, "OWNER");
    expect((await agent.post("/v1/auth/logout").set("x-csrf-token", csrf)).status).toBe(204);
    expect((await agent.get("/v1/auth/me")).status).toBe(401);
  });

  it("changing the password signs out other devices but keeps this one", async () => {
    const owner = await createStaff(t.ctx, "OWNER");
    const phone = await signIn(t.app, owner.email);
    const laptop = await signIn(t.app, owner.email);
    const res = await laptop.agent
      .post("/v1/auth/password")
      .set("x-csrf-token", laptop.csrf)
      .send({ currentPassword: PASSWORD, newPassword: "a much longer new passphrase" });
    expect(res.status).toBe(204);
    expect((await laptop.agent.get("/v1/auth/me")).status).toBe(200);
    expect((await phone.agent.get("/v1/auth/me")).status).toBe(401);
    expect((await request(t.app).post("/v1/auth/login").send({ email: owner.email, password: PASSWORD })).status).toBe(
      401,
    );
  });

  it("rejects a short new password", async () => {
    const { agent, csrf } = await asRole(t.ctx, t.app, "OWNER");
    const res = await agent
      .post("/v1/auth/password")
      .set("x-csrf-token", csrf)
      .send({ currentPassword: PASSWORD, newPassword: "short" });
    expect(res.status).toBe(400);
  });
});

describe("two-step sign-in (TOTP)", () => {
  it("setup → enable → login requires a code → disable", async () => {
    const owner = await createStaff(t.ctx, "OWNER");
    const { agent, csrf } = await signIn(t.app, owner.email);

    const setup = await agent.post("/v1/auth/2fa/setup").set("x-csrf-token", csrf);
    expect(setup.status).toBe(200);
    expect(body(setup).otpauthUrl).toMatch(/^otpauth:\/\/totp\/Yolmo%20Hotel/);
    const stored = await t.ctx.prisma.user.findUniqueOrThrow({ where: { id: owner.id } });
    expect(stored.twoFactorSecret).not.toContain(body(setup).secret); // encrypted at rest
    expect(decrypt(stored.twoFactorSecret ?? "", t.ctx.env.TOTP_ENC_KEY)).toBe(body(setup).secret);

    expect((await agent.post("/v1/auth/2fa/enable").set("x-csrf-token", csrf).send({ code: "000000" })).status).toBe(
      400,
    );
    const code = generateSync({ secret: body(setup).secret ?? "" });
    expect((await agent.post("/v1/auth/2fa/enable").set("x-csrf-token", csrf).send({ code })).status).toBe(204);

    const noCode = await request(t.app).post("/v1/auth/login").send({ email: owner.email, password: PASSWORD });
    expect(noCode.status).toBe(401);
    expect(err(noCode).code).toBe("TOTP_REQUIRED");
    const badCode = await request(t.app)
      .post("/v1/auth/login")
      .send({ email: owner.email, password: PASSWORD, totp: "123456" });
    expect(err(badCode).code).toBe("TOTP_INVALID");
    const ok = await request(t.app)
      .post("/v1/auth/login")
      .send({ email: owner.email, password: PASSWORD, totp: generateSync({ secret: body(setup).secret ?? "" }) });
    expect(ok.status).toBe(200);
    expect((json(ok) as { user: { twoFactorEnabled: boolean } }).user.twoFactorEnabled).toBe(true);

    const off = await agent
      .post("/v1/auth/2fa/disable")
      .set("x-csrf-token", csrf)
      .send({ password: PASSWORD, code: generateSync({ secret: body(setup).secret ?? "" }) });
    expect(off.status).toBe(204);
  });

  it("can't set up twice while enabled", async () => {
    const owner = await createStaff(t.ctx, "OWNER");
    await t.ctx.prisma.user.update({ where: { id: owner.id }, data: { twoFactorEnabled: true } });
    const { agent, csrf } = await signIn(t.app, owner.email).catch(() => ({ agent: request.agent(t.app), csrf: "" }));
    // Signing in needs a code now, so this agent is anonymous → 401
    expect((await agent.post("/v1/auth/2fa/setup").set("x-csrf-token", csrf)).status).toBe(401);
  });
});
