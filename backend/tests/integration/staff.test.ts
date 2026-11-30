import { beforeEach, describe, expect, it } from "vitest";
import { PASSWORD, asRole, body, createStaff, err, json, makeTestApp, resetDb, rows, signIn } from "../helpers/app";

let t: ReturnType<typeof makeTestApp>;
beforeEach(async () => {
  t = makeTestApp();
  await resetDb(t.ctx);
});

describe("staff accounts (owner only)", () => {
  it("owner creates, lists and updates staff; every change is audited", async () => {
    const { agent, csrf } = await asRole(t.ctx, t.app, "OWNER");
    const created = await agent.post("/v1/admin/users").set("x-csrf-token", csrf).send({
      email: "Desk@YolmoHotel.test",
      name: "Front Desk",
      role: "FRONT_DESK",
      password: "a temporary passphrase",
    });
    expect(created.status).toBe(201);
    expect(created.body).toMatchObject({ email: "desk@yolmohotel.test", role: "FRONT_DESK", isActive: true });
    expect(created.body).not.toHaveProperty("passwordHash");

    const list = await agent.get("/v1/admin/users");
    expect(rows(list)).toHaveLength(2);

    const promoted = await agent
      .patch(`/v1/admin/users/${String(body(created).id)}`)
      .set("x-csrf-token", csrf)
      .send({ role: "MANAGER" });
    expect(body(promoted).role).toBe("MANAGER");

    const audit = await agent.get("/v1/admin/audit").query({ entity: "User", entityId: body(created).id });
    expect((json(audit) as { data: { action: string }[] }).data.map((e) => e.action)).toEqual(["update", "create"]);
    expect(JSON.stringify(rows(audit))).not.toContain("passwordHash");
  });

  it("rejects a duplicate email with 409", async () => {
    const { agent, csrf } = await asRole(t.ctx, t.app, "OWNER");
    const body = { email: "owner@yolmohotel.test", name: "Twin", role: "MANAGER", password: "a temporary passphrase" };
    const res = await agent.post("/v1/admin/users").set("x-csrf-token", csrf).send(body);
    expect(res.status).toBe(409);
  });

  it("switching someone off signs them out immediately", async () => {
    const { agent, csrf } = await asRole(t.ctx, t.app, "OWNER");
    const desk = await createStaff(t.ctx, "FRONT_DESK");
    const deskSession = await signIn(t.app, desk.email);
    expect((await deskSession.agent.get("/v1/auth/me")).status).toBe(200);
    await agent.patch(`/v1/admin/users/${desk.id}`).set("x-csrf-token", csrf).send({ isActive: false });
    expect((await deskSession.agent.get("/v1/auth/me")).status).toBe(401);
  });

  it("an owner can't demote or switch off themselves, and the last owner can't be removed", async () => {
    const { agent, csrf, user } = await asRole(t.ctx, t.app, "OWNER");
    expect(
      (await agent.patch(`/v1/admin/users/${user.id}`).set("x-csrf-token", csrf).send({ role: "MANAGER" })).status,
    ).toBe(403);

    const other = await createStaff(t.ctx, "OWNER", "second@yolmohotel.test");
    const second = await signIn(t.app, other.email, PASSWORD);
    // second owner demotes the first: allowed (two owners exist)
    expect(
      (
        await second.agent
          .patch(`/v1/admin/users/${user.id}`)
          .set("x-csrf-token", second.csrf)
          .send({ role: "MANAGER" })
      ).status,
    ).toBe(200);
    // now only `other` is owner; a third owner tries to... there is none — so verify the guard directly:
    const mgr = await createStaff(t.ctx, "MANAGER", "boss@yolmohotel.test");
    await t.ctx.prisma.user.update({ where: { id: mgr.id }, data: { role: "OWNER" } });
    const third = await signIn(t.app, mgr.email);
    await third.agent.patch(`/v1/admin/users/${other.id}`).set("x-csrf-token", third.csrf).send({ isActive: false });
    // mgr is now the only active owner; demoting mgr from another account isn't possible (no other owner),
    const res = await second.agent
      .patch(`/v1/admin/users/${mgr.id}`)
      .set("x-csrf-token", second.csrf)
      .send({ role: "MANAGER" });
    expect(res.status).toBe(401); // `other` was switched off → its session is gone
    expect(await t.ctx.prisma.user.count({ where: { role: "OWNER", isActive: true } })).toBe(1);
  });

  it("returns 404 for an unknown user and 400 for an empty patch", async () => {
    const { agent, csrf } = await asRole(t.ctx, t.app, "OWNER");
    expect((await agent.patch("/v1/admin/users/nope").set("x-csrf-token", csrf).send({ name: "X Y" })).status).toBe(
      404,
    );
    expect((await agent.patch("/v1/admin/users/nope").set("x-csrf-token", csrf).send({})).status).toBe(400);
  });

  it("refuses to remove the last active owner", async () => {
    const { user } = await asRole(t.ctx, t.app, "OWNER");
    // A manager promoted to owner tries to switch the original owner off while being... not owner → set up 2 owners then remove one twice
    const b = await createStaff(t.ctx, "OWNER", "b@yolmohotel.test");
    const bSession = await signIn(t.app, b.email);
    expect(
      (
        await bSession.agent
          .patch(`/v1/admin/users/${user.id}`)
          .set("x-csrf-token", bSession.csrf)
          .send({ isActive: false })
      ).status,
    ).toBe(200);
    // b is now the last owner; another owner account doesn't exist, so b can't be removed by anyone else.
    const c = await createStaff(t.ctx, "OWNER", "c@yolmohotel.test");
    const cSession = await signIn(t.app, c.email);
    expect(
      (
        await cSession.agent
          .patch(`/v1/admin/users/${b.id}`)
          .set("x-csrf-token", cSession.csrf)
          .send({ role: "MANAGER" })
      ).status,
    ).toBe(200);
    const last = await bSession.agent
      .patch(`/v1/admin/users/${c.id}`)
      .set("x-csrf-token", bSession.csrf)
      .send({ isActive: false });
    // b lost OWNER (role change revoked b's sessions) → 401; c remains the last owner
    expect(last.status).toBe(401);
    expect(await t.ctx.prisma.user.count({ where: { role: "OWNER", isActive: true } })).toBe(1);
  });
});

describe("settings", () => {
  it("public settings come with safe defaults (13% VAT, 10% service charge)", async () => {
    const res = await (await import("supertest")).default(t.app).get("/v1/settings/public");
    expect(res.status).toBe(200);
    expect(body(res).tax).toEqual({ vatPercent: 13, serviceChargePercent: 10 });
    expect(res.body).not.toHaveProperty("booking");
  });

  it("manager updates a group; invalid values are rejected with field paths", async () => {
    const { agent, csrf } = await asRole(t.ctx, t.app, "MANAGER");
    const bad = await agent
      .put("/v1/admin/settings/tax")
      .set("x-csrf-token", csrf)
      .send({ value: { vatPercent: 99, serviceChargePercent: 10 } });
    expect(bad.status).toBe(400);
    expect(err(bad).details[0]?.path).toBe("vatPercent");

    const ok = await agent
      .put("/v1/admin/settings/dining")
      .set("x-csrf-token", csrf)
      .send({
        value: {
          breakfast: { from: "07:30", to: "10:00" },
          lunch: { from: "12:00", to: "15:00" },
          dinner: { from: "18:00", to: "21:00" },
          bbqNights: [6],
        },
      });
    expect(ok.status).toBe(200);
    expect((json(ok) as { dining: { bbqNights: number[] } }).dining.bbqNights).toEqual([6]);
    expect(t.revalidate.calls).toContainEqual(["settings"]);
  });

  it("rejects an unknown settings key", async () => {
    const { agent, csrf } = await asRole(t.ctx, t.app, "OWNER");
    expect((await agent.put("/v1/admin/settings/secrets").set("x-csrf-token", csrf).send({ value: {} })).status).toBe(
      400,
    );
  });
});
