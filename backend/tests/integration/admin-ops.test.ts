import request from "supertest";
import { beforeEach, describe, expect, it } from "vitest";
import type { Role } from "../../src/generated/prisma/enums";
import { asRole, err, makeTestApp, resetDb } from "../helpers/app";

/*
 * Staff operations: bookings (walk-in, status, payments, refunds, CSV), calendar, rates, sessions, offers, guests,
 * dashboard and reports — with the role rules the API enforces even if the UI is bypassed.
 * Clock: Sunday 15 March 2026, 10:00 Nepal time.
 */

let clock = new Date("2026-03-15T04:15:00Z");
let t: ReturnType<typeof makeTestApp>;
let typeId = "";
let expId = "";

beforeEach(async () => {
  clock = new Date("2026-03-15T04:15:00Z");
  t = makeTestApp({ FORM_RATE_LIMIT_PER_HOUR: "1000", RATE_LIMIT_PER_MIN: "10000" }, () => clock);
  await resetDb(t.ctx);
  const p = t.ctx.prisma;
  const type = await p.roomType.create({
    data: {
      slug: "garden-room",
      name: { en: "Garden Room" },
      summary: { en: "s" },
      description: { en: "d" },
      sizeM2: 28,
      maxAdults: 2,
      maxChildren: 1,
      bedType: "king",
      view: "garden",
      amenities: [],
      baseRatePaisa: 1_250_000,
    },
  });
  typeId = type.id;
  for (const n of ["101", "102"]) await p.room.create({ data: { number: n, roomTypeId: type.id } });
  await p.ratePlan.create({
    data: {
      roomTypeId: type.id,
      code: "flex-bb",
      name: { en: "Flexible" },
      refundable: true,
      breakfastIncluded: true,
      cancellationDays: 3,
    },
  });
  expId = (
    await p.experience.create({
      data: {
        slug: "tea-tasting",
        name: { en: "Tea tasting" },
        summary: { en: "s" },
        body: { en: { type: "doc" } },
        durationMin: 90,
        pricePaisa: 150_000,
        maxGuests: 6,
        category: "TEA",
        isHotelRun: true,
      },
    })
  ).id;
});

async function staff(role: Role) {
  const s = await asRole(t.ctx, t.app, role);
  const send = (method: "get" | "post" | "patch" | "put" | "delete", path: string, body?: object) =>
    s.agent[method](path).set("x-csrf-token", s.csrf).send(body);
  return { ...s, send };
}

const walkIn = (over: Record<string, unknown> = {}) => ({
  stay: {
    checkIn: "2026-03-15",
    checkOut: "2026-03-17",
    adults: 2,
    children: 0,
    rooms: 1,
    roomTypeId: typeId,
    ratePlanCode: "flex-bb",
  },
  guest: { name: "Pema Sherpa", email: "pema@example.com", phone: "+977 9811111111" },
  source: "walk-in",
  payment: { status: "PAID", provider: "CASH" },
  locale: "en",
  ...over,
});

interface AdminBooking {
  id: string;
  ref: string;
  status: string;
  rooms: string[];
  totalPaisa: number;
  paidPaisa: number;
  balancePaisa: number;
  actions: string[];
  payments: { id: string; amountPaisa: number; status: string; provider: string }[];
  history: { action: string; by: string | null }[];
}
const b = (res: { body: unknown }) => res.body as AdminBooking;

describe("walk-in / phone bookings", () => {
  it("front desk books a walk-in: confirmed, rooms taken, cash recorded, guest emailed, audited", async () => {
    const desk = await staff("FRONT_DESK");
    const res = await desk.send("post", "/v1/admin/bookings", walkIn());
    expect(res.status).toBe(201);
    expect(b(res)).toMatchObject({
      status: "CONFIRMED",
      rooms: ["101"],
      totalPaisa: 3_107_500,
      paidPaisa: 3_107_500,
      balancePaisa: 0,
    });
    expect(b(res).payments.map((p) => [p.provider, p.status])).toEqual([["CASH", "PAID"]]);
    expect(await t.ctx.prisma.roomNight.count({ where: { holdExpiresAt: null } })).toBe(2);
    expect(t.mail.jobs.map((j) => j.template)).toEqual(["bookingConfirmed"]);
    expect(b(res).history.map((h) => [h.action, h.by])).toEqual([
      ["created (walk-in)", null],
      ["booked (walk-in)", "FRONT_DESK Person"],
    ]);
  });

  it("can't overbook: the third room for the same night is refused", async () => {
    const desk = await staff("FRONT_DESK");
    expect((await desk.send("post", "/v1/admin/bookings", walkIn())).status).toBe(201);
    expect((await desk.send("post", "/v1/admin/bookings", walkIn())).status).toBe(201);
    const third = await desk.send("post", "/v1/admin/bookings", walkIn());
    expect(third.status).toBe(409);
    expect(err(third).code).toBe("ROOM_UNAVAILABLE");
  });

  it("pay at the hotel leaves a balance; recording the payment clears it", async () => {
    const desk = await staff("FRONT_DESK");
    const res = await desk.send(
      "post",
      "/v1/admin/bookings",
      walkIn({ payment: { status: "UNPAID" }, guest: { name: "No Email", phone: "+977 9800000001" } }),
    );
    expect(b(res).balancePaisa).toBe(3_107_500);
    expect(b(res).actions).toContain("record-payment");
    expect(t.mail.jobs).toHaveLength(0); // no email address → no email
    const tooMuch = await desk.send("post", `/v1/admin/bookings/${b(res).id}/payments`, {
      provider: "CASH",
      amountPaisa: 9_999_999,
    });
    expect(tooMuch.status).toBe(400);
    const paid = await desk.send("post", `/v1/admin/bookings/${b(res).id}/payments`, {
      provider: "CARD",
      amountPaisa: 3_107_500,
      reference: "POS 4411",
    });
    expect(b(paid)).toMatchObject({ balancePaisa: 0 });
    expect(b(paid).actions).not.toContain("record-payment");
  });

  it("quotes price and free rooms before booking", async () => {
    const desk = await staff("FRONT_DESK");
    const q = await desk.agent
      .get("/v1/admin/bookings/quote")
      .query({ checkIn: "2026-03-15", checkOut: "2026-03-17", roomTypeId: typeId, ratePlanCode: "flex-bb" });
    expect(q.body).toMatchObject({ free: 2, price: { totalPaisa: 3_107_500 }, closedDates: [] });
  });
});

describe("status changes", () => {
  it("check-in only from the arrival day; check-out early frees tonight onwards", async () => {
    const desk = await staff("FRONT_DESK");
    const future = b(
      await desk.send(
        "post",
        "/v1/admin/bookings",
        walkIn({
          stay: {
            checkIn: "2026-03-20",
            checkOut: "2026-03-22",
            adults: 2,
            children: 0,
            rooms: 1,
            roomTypeId: typeId,
            ratePlanCode: "flex-bb",
          },
        }),
      ),
    );
    expect(future.actions).not.toContain("check-in");
    expect((await desk.send("post", `/v1/admin/bookings/${future.id}/status`, { action: "check-in" })).status).toBe(
      409,
    );

    const now = b(await desk.send("post", "/v1/admin/bookings", walkIn()));
    const inHouse = await desk.send("post", `/v1/admin/bookings/${now.id}/status`, { action: "check-in" });
    expect(b(inHouse).status).toBe("CHECKED_IN");
    const out = await desk.send("post", `/v1/admin/bookings/${now.id}/status`, { action: "check-out" });
    expect(b(out).status).toBe("CHECKED_OUT");
    // Left on the first day: both nights (15th, 16th) are released for resale.
    expect(await t.ctx.prisma.roomNight.count({ where: { bookingId: now.id } })).toBe(0);
  });

  it("no-show keeps the first night and releases the rest", async () => {
    const desk = await staff("FRONT_DESK");
    const bk = b(await desk.send("post", "/v1/admin/bookings", walkIn()));
    expect(b(await desk.send("post", `/v1/admin/bookings/${bk.id}/status`, { action: "no-show" })).status).toBe(
      "NO_SHOW",
    );
    const nights = await t.ctx.prisma.roomNight.findMany({ where: { bookingId: bk.id } });
    expect(nights.map((n) => n.date.toISOString().slice(0, 10))).toEqual(["2026-03-15"]);
  });

  it("cancel with the policy refund (anyone), a custom refund (managers only), never more than paid", async () => {
    const desk = await staff("FRONT_DESK");
    const future = {
      stay: {
        checkIn: "2026-04-10",
        checkOut: "2026-04-12",
        adults: 2,
        children: 0,
        rooms: 1,
        roomTypeId: typeId,
        ratePlanCode: "flex-bb",
      },
    };
    const one = b(await desk.send("post", "/v1/admin/bookings", walkIn(future)));
    t.mail.jobs.length = 0;
    const custom = await desk.send("post", `/v1/admin/bookings/${one.id}/status`, {
      action: "cancel",
      refundPaisa: 1000,
    });
    expect(custom.status).toBe(403);
    const policy = await desk.send("post", `/v1/admin/bookings/${one.id}/status`, {
      action: "cancel",
      note: "Guest called",
    });
    expect(b(policy).status).toBe("CANCELLED");
    expect(
      b(policy)
        .payments.filter((p) => p.amountPaisa < 0)
        .map((p) => [p.amountPaisa, p.status]),
    ).toEqual([[-3_107_500, "PENDING"]]);
    expect(t.mail.jobs.map((j) => j.template)).toEqual(["bookingCancelled"]);
    expect(b(policy).history.at(-1)?.action).toBe("cancel: Guest called");

    const manager = await staff("MANAGER");
    const two = b(await manager.send("post", "/v1/admin/bookings", walkIn(future)));
    expect(
      (await manager.send("post", `/v1/admin/bookings/${two.id}/status`, { action: "cancel", refundPaisa: 99_999_999 }))
        .status,
    ).toBe(400);
    const partial = await manager.send("post", `/v1/admin/bookings/${two.id}/status`, {
      action: "cancel",
      refundPaisa: 1_000_000,
    });
    const refund = b(partial).payments.find((p) => p.amountPaisa < 0);
    expect(refund?.amountPaisa).toBe(-1_000_000);

    // Marking the refund as sent needs the refund permission.
    expect((await desk.send("patch", `/v1/admin/refunds/${refund?.id ?? ""}`, { status: "REFUNDED" })).status).toBe(
      403,
    );
    const sent = await manager.send("patch", `/v1/admin/refunds/${refund?.id ?? ""}`, {
      status: "REFUNDED",
      reference: "KHALTI-RF-1",
    });
    expect(b(sent).payments.find((p) => p.amountPaisa < 0)?.status).toBe("REFUNDED");
    expect((await manager.send("patch", `/v1/admin/refunds/${refund?.id ?? ""}`, { status: "REFUNDED" })).status).toBe(
      409,
    );
  });

  it("resolves a NEEDS_ATTENTION booking when a room is free again", async () => {
    const manager = await staff("MANAGER");
    const bk = b(await manager.send("post", "/v1/admin/bookings", walkIn()));
    await t.ctx.prisma.roomNight.deleteMany({ where: { bookingId: bk.id } });
    await t.ctx.prisma.booking.update({ where: { id: bk.id }, data: { status: "NEEDS_ATTENTION" } });
    const fixed = await manager.send("post", `/v1/admin/bookings/${bk.id}/status`, { action: "resolve" });
    expect(b(fixed).status).toBe("CONFIRMED");
    expect(await t.ctx.prisma.roomNight.count({ where: { bookingId: bk.id } })).toBe(2);
  });
});

describe("lists, search, CSV and calendar", () => {
  it("searches by guest name, filters by status, exports CSV safely", async () => {
    const desk = await staff("FRONT_DESK");
    await desk.send("post", "/v1/admin/bookings", walkIn());
    await desk.send(
      "post",
      "/v1/admin/bookings",
      walkIn({ guest: { name: '=HYPERLINK("x")', email: "", phone: "+977 9800000002" } }),
    );
    const found = await desk.agent.get("/v1/admin/bookings").query({ q: "pema" });
    expect((found.body as { data: { guest: { name: string } }[] }).data.map((r) => r.guest.name)).toEqual([
      "Pema Sherpa",
    ]);
    const none = await desk.agent.get("/v1/admin/bookings").query({ status: "CANCELLED" });
    expect((none.body as { data: unknown[] }).data).toHaveLength(0);

    const csv = await desk.agent.get("/v1/admin/bookings/export.csv");
    expect(csv.headers["content-type"]).toContain("text/csv");
    expect(csv.text.charCodeAt(0)).toBe(0xfeff);
    expect(csv.text).toContain('"Pema Sherpa"');
    // Formula injection neutralised.
    expect(csv.text).toContain(`"'=HYPERLINK(""x"")"`);
    expect((await request(t.app).get("/v1/admin/bookings/export.csv")).status).toBe(401);
  });

  it("calendar shows rooms × dates with who is in which room", async () => {
    const desk = await staff("FRONT_DESK");
    const bk = b(await desk.send("post", "/v1/admin/bookings", walkIn()));
    await desk.send("post", `/v1/admin/bookings/${bk.id}/status`, { action: "check-in" });
    const cal = (await desk.agent.get("/v1/admin/calendar").query({ from: "2026-03-14", days: 5 })).body as {
      dates: string[];
      rooms: { number: string }[];
      nights: { date: string; ref: string; state: string; guest: string }[];
    };
    expect(cal.dates).toEqual(["2026-03-14", "2026-03-15", "2026-03-16", "2026-03-17", "2026-03-18"]);
    expect(cal.rooms.map((r) => r.number)).toEqual(["101", "102"]);
    expect(cal.nights.map((n) => [n.date, n.state, n.guest])).toEqual([
      ["2026-03-15", "checked-in", "Pema Sherpa"],
      ["2026-03-16", "checked-in", "Pema Sherpa"],
    ]);
  });
});

describe("rates", () => {
  it("bulk set price, close, reopen and reset — the public availability follows", async () => {
    const manager = await staff("MANAGER");
    const grid = (await manager.agent.get("/v1/admin/rates").query({ roomTypeId: typeId, from: "2026-04-01", days: 7 }))
      .body as { plans: { id: string }[] };
    const planId = grid.plans[0]?.id ?? "";
    const set = await manager.send("put", "/v1/admin/rates", {
      ratePlanIds: [planId],
      dates: ["2026-04-10", "2026-04-11"],
      pricePaisa: 1_500_000,
    });
    expect(set.body).toEqual({ updated: 2 });
    const avail = async () =>
      (
        (await request(t.app).get("/v1/availability").query({ checkIn: "2026-04-10", checkOut: "2026-04-12" }))
          .body as { offers: { plans: { nightlyPaisa: number[]; unavailableReason: string | null }[] }[] }
      ).offers[0]?.plans[0];
    expect((await avail())?.nightlyPaisa).toEqual([1_500_000, 1_500_000]);
    await manager.send("put", "/v1/admin/rates", { ratePlanIds: [planId], dates: ["2026-04-11"], closed: true });
    expect((await avail())?.unavailableReason).toContain("2026-04-11");
    await manager.send("put", "/v1/admin/rates", {
      ratePlanIds: [planId],
      dates: ["2026-04-10", "2026-04-11"],
      pricePaisa: null,
      closed: false,
    });
    expect(await t.ctx.prisma.rateOverride.count()).toBe(0);
    expect((await avail())?.nightlyPaisa).toEqual([1_250_000, 1_250_000]);
  });

  it("rate plans: create, duplicate code refused, edit; front desk can't touch rates", async () => {
    const manager = await staff("MANAGER");
    const plan = {
      roomTypeId: typeId,
      code: "nonref",
      name: { en: "Non-refundable" },
      refundable: false,
      breakfastIncluded: true,
      cancellationDays: 0,
    };
    expect((await manager.send("post", "/v1/admin/rate-plans", plan)).status).toBe(201);
    expect((await manager.send("post", "/v1/admin/rate-plans", plan)).status).toBe(409);
    const desk = await staff("FRONT_DESK");
    expect((await desk.agent.get("/v1/admin/rates").query({ roomTypeId: typeId, from: "2026-04-01" })).status).toBe(
      403,
    );
  });
});

describe("experience sessions", () => {
  it("creates dates × times in Nepal time, never shrinks below bookings, never deletes booked sessions", async () => {
    const manager = await staff("MANAGER");
    const made = await manager.send("post", `/v1/admin/experiences/${expId}/slots`, {
      dates: ["2026-04-10", "2026-04-11"],
      times: ["10:00", "15:00"],
      capacity: 8,
    });
    expect(made.body).toEqual({ created: 4 });
    expect(
      (
        await manager.send("post", `/v1/admin/experiences/${expId}/slots`, {
          dates: ["2026-04-10"],
          times: ["10:00"],
          capacity: 8,
        })
      ).body,
    ).toEqual({ created: 0 });
    const list = (
      await manager.agent.get(`/v1/admin/experiences/${expId}/slots`).query({ from: "2026-04-10", days: 2 })
    ).body as { id: string; startsAt: string }[];
    expect(list[0]?.startsAt).toBe("2026-04-10T04:15:00.000Z");
    const slotId = list[0]?.id ?? "";
    await t.ctx.prisma.experienceSlot.update({ where: { id: slotId }, data: { booked: 5 } });
    expect((await manager.send("patch", `/v1/admin/slots/${slotId}`, { capacity: 4 })).status).toBe(400);
    expect(
      ((await manager.send("patch", `/v1/admin/slots/${slotId}`, { capacity: 5 })).body as { capacity: number })
        .capacity,
    ).toBe(5);
    expect((await manager.send("delete", `/v1/admin/slots/${slotId}`)).status).toBe(409);
    expect((await manager.send("delete", `/v1/admin/slots/${list[1]?.id ?? ""}`)).status).toBe(204);
  });
});

describe("offers", () => {
  it("promo codes: one kind of discount, valid dates, unused codes can be deleted, used ones only ended", async () => {
    const manager = await staff("MANAGER");
    const base = { code: "monsoon15", validFrom: "2026-06-01", validTo: "2026-09-30" };
    expect(
      err(await manager.send("post", "/v1/admin/promo-codes", { ...base, percentOff: 15, amountOffPaisa: 100_000 }))
        .details[0]?.path,
    ).toBe("percentOff");
    expect(
      err(await manager.send("post", "/v1/admin/promo-codes", { ...base, percentOff: 15, validTo: "2026-05-01" }))
        .details[0]?.path,
    ).toBe("validTo");
    const created = await manager.send("post", "/v1/admin/promo-codes", { ...base, percentOff: 15 });
    expect(created.body).toMatchObject({ code: "MONSOON15", percentOff: 15 });
    expect((await manager.send("post", "/v1/admin/promo-codes", { ...base, percentOff: 10 })).status).toBe(400);
    const id = (created.body as { id: string }).id;
    await t.ctx.prisma.promoCode.update({ where: { id }, data: { used: 1 } });
    expect((await manager.send("delete", `/v1/admin/promo-codes/${id}`)).status).toBe(409);
    expect((await manager.send("patch", `/v1/admin/promo-codes/${id}`, { validTo: "2026-07-01" })).status).toBe(200);
  });

  it("issues gift vouchers with an unambiguous code; front desk can't", async () => {
    const manager = await staff("MANAGER");
    const v = await manager.send("post", "/v1/admin/vouchers", {
      amountPaisa: 1_000_000,
      buyerEmail: "Buyer@Example.com",
      recipientName: "Dawa",
      expiresAt: "2027-03-15",
    });
    expect(v.status).toBe(201);
    expect(v.body).toMatchObject({ balancePaisa: 1_000_000, buyerEmail: "buyer@example.com" });
    expect((v.body as { code: string }).code).toMatch(/^YLMG-[2-9A-HJ-NP-Z]{4}-[2-9A-HJ-NP-Z]{4}$/);
    expect(
      (
        await manager.send("post", "/v1/admin/vouchers", {
          amountPaisa: 1_000_000,
          buyerEmail: "b@example.com",
          recipientName: "Dawa",
          expiresAt: "2026-01-01",
        })
      ).status,
    ).toBe(400);
    const desk = await staff("FRONT_DESK");
    expect((await desk.agent.get("/v1/admin/vouchers")).status).toBe(403);
  });
});

describe("guests, dashboard, reports", () => {
  it("guests: search and stay history", async () => {
    const desk = await staff("FRONT_DESK");
    await desk.send("post", "/v1/admin/bookings", walkIn());
    const list = (await desk.agent.get("/v1/admin/guests").query({ q: "sherpa" })).body as {
      data: { id: string; bookings: number; lastStay: string }[];
    };
    expect(list.data).toHaveLength(1);
    expect(list.data[0]).toMatchObject({ bookings: 1, lastStay: "2026-03-15" });
    const one = (await desk.agent.get(`/v1/admin/guests/${list.data[0]?.id ?? ""}`)).body as {
      history: { status: string }[];
    };
    expect(one.history.map((h) => h.status)).toEqual(["CONFIRMED"]);
  });

  it("dashboard: arrivals and departures for everyone at the desk; money only for managers", async () => {
    const desk = await staff("FRONT_DESK");
    await desk.send("post", "/v1/admin/bookings", walkIn());
    const d = (await desk.agent.get("/v1/admin/dashboard")).body as {
      arrivals: { guest: string; rooms: string[] }[];
      money: unknown;
      roomsTotal: number;
    };
    expect(d.arrivals.map((a) => [a.guest, a.rooms])).toEqual([["Pema Sherpa", ["101"]]]);
    expect(d.roomsTotal).toBe(2);
    expect(d.money).toBeNull();
    const manager = await staff("MANAGER");
    const m = (await manager.agent.get("/v1/admin/dashboard")).body as {
      money: { revenueMtdPaisa: number; occupancyNext7: { occupied: number }[] };
    };
    expect(m.money.revenueMtdPaisa).toBe(3_107_500);
    expect(m.money.occupancyNext7.slice(0, 3).map((o) => o.occupied)).toEqual([1, 1, 0]);
    expect((await desk.agent.get("/v1/admin/reports").query({ from: "2026-03-01", to: "2026-03-31" })).status).toBe(
      403,
    );
  });

  it("reports: occupancy, room revenue excl. tax, ADR, RevPAR and sources", async () => {
    const manager = await staff("MANAGER");
    await manager.send("post", "/v1/admin/bookings", walkIn());
    await manager.send("post", "/v1/admin/bookings", walkIn({ source: "phone" }));
    const r = (await manager.agent.get("/v1/admin/reports").query({ from: "2026-03-15", to: "2026-03-16" })).body as {
      totals: {
        roomNightsSold: number;
        roomNightsAvailable: number;
        occupancyPct: number;
        roomRevenuePaisa: number;
        adrPaisa: number;
        revparPaisa: number;
        bookings: number;
      };
      sources: { source: string; bookings: number }[];
    };
    expect(r.totals).toMatchObject({
      roomNightsSold: 4,
      roomNightsAvailable: 4,
      occupancyPct: 100,
      roomRevenuePaisa: 5_000_000,
      adrPaisa: 1_250_000,
      revparPaisa: 1_250_000,
      bookings: 2,
    });
    expect(r.sources).toEqual(
      expect.arrayContaining([
        { source: "walk-in", bookings: 1 },
        { source: "phone", bookings: 1 },
      ]),
    );
  });

  it("content editors can't see bookings, guests or the dashboard", async () => {
    const editor = await staff("CONTENT_EDITOR");
    for (const path of [
      "/v1/admin/bookings",
      "/v1/admin/guests",
      "/v1/admin/dashboard",
      "/v1/admin/calendar?from=2026-03-15",
    ]) {
      expect((await editor.agent.get(path)).status, path).toBe(403);
    }
  });
});
