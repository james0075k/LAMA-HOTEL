import request from "supertest";
import { beforeEach, describe, expect, it } from "vitest";
import { asRole, body, err, makeTestApp, resetDb, rows } from "../helpers/app";

// Fixed "now": Sunday 15 March 2026, 10:00 in Nepal (04:15 UTC).
const NOW = new Date("2026-03-15T04:15:00Z");
let t: ReturnType<typeof makeTestApp>;
beforeEach(async () => {
  t = makeTestApp({}, () => NOW);
  await resetDb(t.ctx);
});

describe("event enquiries", () => {
  const body = {
    type: "WEDDING",
    date: "2026-11-20",
    guests: 80,
    name: "Asha Rai",
    email: "Asha@Example.com",
    phone: "+977 9800000000",
    message: "A garden ceremony for about eighty guests.",
    locale: "ne",
  };

  it("stores the enquiry and emails the guest (in their language) and the staff", async () => {
    const res = await request(t.app).post("/v1/events/inquiries").send(body);
    expect(res.status).toBe(202);
    expect(res.body).toEqual({ received: true });
    const row = await t.ctx.prisma.eventInquiry.findFirstOrThrow();
    expect(row).toMatchObject({ email: "asha@example.com", status: "NEW", locale: "ne" });
    expect(t.mail.jobs.map((j) => [j.template, j.to, j.locale])).toEqual([
      ["inquiryReceived", "asha@example.com", "ne"],
      ["inquiryAlert", "staff@yolmohotel.test", "en"],
    ]);
  });

  it("silently drops bot submissions (honeypot)", async () => {
    const res = await request(t.app)
      .post("/v1/events/inquiries")
      .send({ ...body, website: "http://spam" });
    expect(res.status).toBe(202);
    expect(await t.ctx.prisma.eventInquiry.count()).toBe(0);
    expect(t.mail.jobs).toHaveLength(0);
  });

  it("rejects a past date and bad fields with helpful messages", async () => {
    const past = await request(t.app)
      .post("/v1/events/inquiries")
      .send({ ...body, date: "2026-03-14" });
    expect(past.status).toBe(400);
    expect(err(past).message).toMatch(/date has passed/);
    const bad = await request(t.app)
      .post("/v1/events/inquiries")
      .send({ ...body, phone: "call me", message: "hi" });
    expect(err(bad).details.map((d: { path: string }) => d.path)).toEqual(expect.arrayContaining(["phone", "message"]));
  });

  it("front desk lists and updates enquiries; filters by status", async () => {
    await request(t.app).post("/v1/events/inquiries").send(body);
    await request(t.app)
      .post("/v1/events/inquiries")
      .send({ ...body, type: "CORPORATE", date: null });
    const { agent, csrf } = await asRole(t.ctx, t.app, "FRONT_DESK");
    const list = await agent.get("/v1/admin/inquiries");
    expect(rows(list)).toHaveLength(2);
    const id = rows(list)[0]?.id ?? "";
    const upd = await agent
      .patch(`/v1/admin/inquiries/${id}`)
      .set("x-csrf-token", csrf)
      .send({ status: "CONTACTED", staffNotes: "Called back" });
    expect(upd.body).toMatchObject({ status: "CONTACTED", staffNotes: "Called back" });
    expect(rows(await agent.get("/v1/admin/inquiries?status=CONTACTED"))).toHaveLength(1);
    expect((await agent.patch(`/v1/admin/inquiries/${id}`).set("x-csrf-token", csrf).send({})).status).toBe(400);
    expect(
      (await agent.patch("/v1/admin/inquiries/missing").set("x-csrf-token", csrf).send({ status: "CLOSED" })).status,
    ).toBe(404);
  });

  it("limits a single IP to 10 submissions an hour", async () => {
    for (let i = 0; i < 10; i++) await request(t.app).post("/v1/events/inquiries").send(body);
    const blocked = await request(t.app).post("/v1/events/inquiries").send(body);
    expect(blocked.status).toBe(429);
    expect(err(blocked).message).toMatch(/WhatsApp/);
  });
});

describe("dining reservations", () => {
  const base = {
    date: "2026-03-20",
    time: "19:30",
    meal: "DINNER",
    guests: 4,
    name: "Ram",
    phone: "+977 9811111111",
    email: "ram@example.com",
    locale: "en",
  };

  it("accepts a valid dinner request and emails guest + staff", async () => {
    const res = await request(t.app).post("/v1/dining/reservations").send(base);
    expect(res.status).toBe(202);
    expect(t.mail.jobs.map((j) => j.template)).toEqual(["diningReceived", "diningAlert"]);
  });

  it("checks meal hours from settings and explains the window", async () => {
    const res = await request(t.app)
      .post("/v1/dining/reservations")
      .send({ ...base, time: "16:00" });
    expect(res.status).toBe(400);
    expect(err(res).message).toBe("We serve dinner 18:30–21:30. Pick a time in that window.");
  });

  it("only takes open BBQ on BBQ nights (Fri/Sat by default)", async () => {
    // 2026-03-20 is a Friday, 2026-03-18 a Wednesday
    expect(
      (
        await request(t.app)
          .post("/v1/dining/reservations")
          .send({ ...base, meal: "BBQ" })
      ).status,
    ).toBe(202);
    const wed = await request(t.app)
      .post("/v1/dining/reservations")
      .send({ ...base, meal: "BBQ", date: "2026-03-18" });
    expect(wed.status).toBe(400);
    expect(err(wed).message).toMatch(/BBQ isn't on that night/);
  });

  it("uses Nepal's date: today is fine, yesterday and > 6 months ahead are not", async () => {
    expect(
      (
        await request(t.app)
          .post("/v1/dining/reservations")
          .send({ ...base, date: "2026-03-15" })
      ).status,
    ).toBe(202);
    expect(
      (
        await request(t.app)
          .post("/v1/dining/reservations")
          .send({ ...base, date: "2026-03-14" })
      ).status,
    ).toBe(400);
    expect(
      (
        await request(t.app)
          .post("/v1/dining/reservations")
          .send({ ...base, date: "2026-12-01" })
      ).status,
    ).toBe(400);
  });

  it("no email address → no guest email, staff still alerted; honeypot drops", async () => {
    await request(t.app)
      .post("/v1/dining/reservations")
      .send({ ...base, email: undefined, time: "08:00", meal: "BREAKFAST" });
    expect(t.mail.jobs.map((j) => j.template)).toEqual(["diningAlert"]);
    await request(t.app)
      .post("/v1/dining/reservations")
      .send({ ...base, website: "x" });
    expect(await t.ctx.prisma.diningReservation.count()).toBe(1);
  });

  it("staff filter by date and confirm", async () => {
    await request(t.app).post("/v1/dining/reservations").send(base);
    await request(t.app)
      .post("/v1/dining/reservations")
      .send({ ...base, date: "2026-03-21" });
    const { agent, csrf } = await asRole(t.ctx, t.app, "FRONT_DESK");
    const day = await agent.get("/v1/admin/dining/reservations?date=2026-03-21");
    expect(rows(day)).toHaveLength(1);
    const ok = await agent
      .patch(`/v1/admin/dining/reservations/${rows(day)[0]?.id ?? ""}`)
      .set("x-csrf-token", csrf)
      .send({ status: "CONFIRMED" });
    expect(body(ok).status).toBe("CONFIRMED");
    expect(
      (await agent.patch("/v1/admin/dining/reservations/nope").set("x-csrf-token", csrf).send({ status: "DECLINED" }))
        .status,
    ).toBe(404);
  });
});

describe("newsletter (double opt-in)", () => {
  it("subscribe → email with link → confirm → unsubscribe", async () => {
    const res = await request(t.app).post("/v1/newsletter").send({ email: "Guest@Example.com", locale: "ne" });
    expect(res.status).toBe(202);
    const job = t.mail.jobs[0];
    expect(job?.template).toBe("newsletterConfirm");
    const url = job?.template === "newsletterConfirm" ? job.data.confirmUrl : "";
    expect(url).toMatch(/^http:\/\/localhost:3000\/ne\/newsletter\/confirm\?token=/);
    const token = new URL(url).searchParams.get("token") ?? "";

    expect((await request(t.app).post("/v1/newsletter/confirm").send({ token })).status).toBe(200);
    expect((await t.ctx.prisma.subscriber.findFirstOrThrow()).confirmedAt).toEqual(NOW);
    expect((await request(t.app).post("/v1/newsletter/unsubscribe").send({ token })).status).toBe(200);
    expect((await t.ctx.prisma.subscriber.findFirstOrThrow()).unsubscribedAt).toEqual(NOW);
    expect(
      (
        await request(t.app)
          .post("/v1/newsletter/confirm")
          .send({ token: "x".repeat(30) })
      ).status,
    ).toBe(404);
    expect(
      (
        await request(t.app)
          .post("/v1/newsletter/unsubscribe")
          .send({ token: "x".repeat(30) })
      ).status,
    ).toBe(404);
  });

  it("answers the same for an existing subscriber without re-sending (no enumeration, no spam)", async () => {
    await request(t.app).post("/v1/newsletter").send({ email: "a@example.com", locale: "en" });
    const token =
      new URL((t.mail.jobs[0] as { data: { confirmUrl: string } }).data.confirmUrl).searchParams.get("token") ?? "";
    await request(t.app).post("/v1/newsletter/confirm").send({ token });
    const again = await request(t.app).post("/v1/newsletter").send({ email: "a@example.com", locale: "en" });
    expect(again.status).toBe(202);
    expect(t.mail.jobs).toHaveLength(1);
    await request(t.app).post("/v1/newsletter").send({ email: "b@example.com", locale: "en", website: "bot" });
    expect(await t.ctx.prisma.subscriber.count()).toBe(1);
  });

  it("managers can list subscribers; front desk can't", async () => {
    await request(t.app).post("/v1/newsletter").send({ email: "a@example.com", locale: "en" });
    expect(rows(await (await asRole(t.ctx, t.app, "MANAGER")).agent.get("/v1/admin/subscribers"))).toHaveLength(1);
    expect((await (await asRole(t.ctx, t.app, "FRONT_DESK")).agent.get("/v1/admin/subscribers")).status).toBe(403);
  });
});
