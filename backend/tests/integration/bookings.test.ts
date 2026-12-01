import request from "supertest";
import { afterAll, beforeAll, beforeEach, describe, expect, it } from "vitest";
import { bookingToken } from "../../src/lib/booking-ref";
import { startMockGateway, type MockGateway } from "../mock-gateway/server";
import { err, makeTestApp, resetDb } from "../helpers/app";

/*
 * Booking engine end to end against real Postgres and the mock gateways (real HTTP, real signatures).
 * Clock: Sunday 15 March 2026, 10:00 Nepal time. Stay: 10 → 12 April (2 nights).
 */

const ESEWA_SECRET = "8gBm/:&EnhH.1/q";
const START = new Date("2026-03-15T04:15:00Z");
let clock = START;
const advance = (minutes: number) => {
  clock = new Date(clock.getTime() + minutes * 60_000);
};

let gw: MockGateway;
let t: ReturnType<typeof makeTestApp>;
let keySeq = 0;
const key = () => `test-key-${String(++keySeq)}-${String(Date.now())}`;

beforeAll(async () => {
  gw = await startMockGateway({ esewaSecret: ESEWA_SECRET });
});
afterAll(async () => {
  await gw.close();
});

function app() {
  return makeTestApp(
    {
      KHALTI_SECRET_KEY: "test_secret_key_khalti",
      KHALTI_BASE_URL: `${gw.url}/khalti`,
      ESEWA_PRODUCT_CODE: "EPAYTEST",
      ESEWA_SECRET_KEY: ESEWA_SECRET,
      ESEWA_FORM_URL: `${gw.url}/esewa/form`,
      ESEWA_STATUS_URL: `${gw.url}/esewa/status`,
      CARD_GATEWAY: "mock",
      MOCK_GATEWAY_URL: gw.url,
      FORM_RATE_LIMIT_PER_HOUR: "1000",
      RATE_LIMIT_PER_MIN: "10000",
    },
    () => clock,
  );
}

interface Fixture {
  typeId: string;
  roomIds: string[];
  slotId: string;
}

/** One room type ("garden-room", NPR 12,500), `rooms` rooms, a flexible plan (3 days), a non-refundable plan, a tea tasting slot. */
async function fixture(rooms = 2, slotCapacity = 8): Promise<Fixture> {
  const p = t.ctx.prisma;
  const type = await p.roomType.create({
    data: {
      slug: "garden-room",
      name: { en: "Garden Room", ne: "बगैंचा कोठा" },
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
  const roomIds: string[] = [];
  for (let i = 1; i <= rooms; i++) {
    roomIds.push((await p.room.create({ data: { number: `10${String(i)}`, roomTypeId: type.id } })).id);
  }
  await p.ratePlan.create({
    data: {
      roomTypeId: type.id,
      code: "flex-bb",
      name: { en: "Flexible, breakfast included" },
      refundable: true,
      breakfastIncluded: true,
      cancellationDays: 3,
    },
  });
  await p.ratePlan.create({
    data: {
      roomTypeId: type.id,
      code: "nonref",
      name: { en: "Non-refundable" },
      refundable: false,
      breakfastIncluded: true,
      cancellationDays: 0,
      minNights: 2,
    },
  });
  const exp = await p.experience.create({
    data: {
      slug: "tea-tasting",
      name: { en: "Tea tasting", ne: "चिया स्वाद" },
      summary: { en: "s" },
      body: { en: { type: "doc" } },
      durationMin: 90,
      pricePaisa: 150_000,
      maxGuests: 6,
      category: "TEA",
      isHotelRun: true,
    },
  });
  const slot = await p.experienceSlot.create({
    data: { experienceId: exp.id, startsAt: new Date("2026-04-11T04:15:00Z"), capacity: slotCapacity },
  });
  return { typeId: type.id, roomIds, slotId: slot.id };
}

const stay = (over: Record<string, unknown> = {}) => ({
  checkIn: "2026-04-10",
  checkOut: "2026-04-12",
  adults: 2,
  children: 0,
  rooms: 1,
  roomType: "garden-room",
  ratePlan: "flex-bb",
  ...over,
});
const guest = { name: "Asha Rai", email: "asha@example.com", phone: "+977 9800000000" };

interface View {
  ref: string;
  token: string;
  status: string;
  totalPaisa: number;
  holdExpiresAt: string | null;
  paidPaisa: number;
  refundPaisa: number;
  cancellation: { allowed: boolean; refundable: boolean; freeUntil: string | null };
}
const view = (res: { body: unknown }) => res.body as View;

async function hold(body: Record<string, unknown> = { stay: stay() }, k = key()) {
  return request(t.app).post("/v1/bookings/hold").set("Idempotency-Key", k).send(body);
}

async function checkout(v: View, provider: string, k = key()) {
  return request(t.app)
    .post(`/v1/bookings/${v.ref}/checkout`)
    .set("Idempotency-Key", k)
    .send({ token: v.token, provider, guest });
}

/** Browser → gateway page → "Pay" → back to our return URL → final redirect. Returns the site URL we end on. */
async function payAtGateway(
  redirect: { kind: string; url?: string; action?: string; fields?: Record<string, string> },
  choice: "complete" | "cancel" | "decline" = "complete",
) {
  let gatewayPage: string;
  if (redirect.kind === "form") {
    const res = await fetch(redirect.action ?? "", {
      method: "POST",
      body: new URLSearchParams(redirect.fields),
      redirect: "manual",
    });
    expect(res.status).toBe(200);
    const html = await res.text();
    const action = /action="([^"]+\/(complete|cancel))"/g;
    const actions = [...html.matchAll(action)].map((m) => m[1] ?? "");
    gatewayPage = `${gw.url}${actions.find((a) => a.endsWith(choice === "complete" ? "complete" : "cancel")) ?? ""}`;
  } else {
    const html = await (await fetch(redirect.url ?? "")).text();
    const actions = [...html.matchAll(/action="([^"]+)"/g)].map((m) => m[1] ?? "");
    gatewayPage = `${gw.url}${actions.find((a) => a.endsWith(choice)) ?? actions[1] ?? ""}`;
  }
  const back = await fetch(gatewayPage, { method: "POST", redirect: "manual" });
  expect(back.status).toBe(303);
  const ourReturn = new URL(back.headers.get("location") ?? "");
  const final = await request(t.app).get(`${ourReturn.pathname}${ourReturn.search}`);
  expect(final.status).toBe(303);
  return { location: String(final.headers.location), returnUrl: ourReturn };
}

const booking = (ref: string) =>
  t.ctx.prisma.booking.findUniqueOrThrow({ where: { ref }, include: { payments: true, items: true } });
const nightsOf = (ref: string) => t.ctx.prisma.roomNight.findMany({ where: { booking: { ref } } });

beforeEach(async () => {
  clock = START;
  t = app();
  await resetDb(t.ctx);
  gw.tamper.khaltiAmountDelta = 0;
  gw.tamper.esewaAmountDelta = 0;
  gw.tamper.down = false;
});

/* ───────────────────────── Availability ───────────────────────── */

describe("GET /v1/availability", () => {
  it("prices every plan with service charge and VAT, and counts free rooms", async () => {
    await fixture(3);
    const res = await request(t.app)
      .get("/v1/availability")
      .query({ checkIn: "2026-04-10", checkOut: "2026-04-12", adults: 2 });
    expect(res.status).toBe(200);
    expect(res.headers["cache-control"]).toBe("no-store");
    const offer = (
      res.body as {
        offers: {
          roomsLeft: number;
          fits: boolean;
          plans: { code: string; price: { totalPaisa: number }; freeCancellationUntil: string | null }[];
        }[];
      }
    ).offers[0];
    expect(offer?.roomsLeft).toBe(3);
    expect(offer?.fits).toBe(true);
    const flex = offer?.plans.find((p) => p.code === "flex-bb");
    // 25,000 + 10 % + 13 % VAT = 31,075
    expect(flex?.price.totalPaisa).toBe(3_107_500);
    // Free cancellation until 3 days before check-in at 14:00 Nepal time = 08:15 UTC
    expect(flex?.freeCancellationUntil).toBe("2026-04-07T08:15:00.000Z");
    expect(offer?.plans.find((p) => p.code === "nonref")?.freeCancellationUntil).toBeNull();
  });

  it("uses date overrides, reports closed dates and minimum stays", async () => {
    await fixture();
    const plan = await t.ctx.prisma.ratePlan.findFirstOrThrow({ where: { code: "flex-bb" } });
    await t.ctx.prisma.rateOverride.create({
      data: { ratePlanId: plan.id, date: new Date("2026-04-11T00:00:00Z"), pricePaisa: 1_500_000 },
    });
    const res = await request(t.app).get("/v1/availability").query({ checkIn: "2026-04-10", checkOut: "2026-04-12" });
    const plans = (
      res.body as { offers: { plans: { code: string; nightlyPaisa: number[]; unavailableReason: string | null }[] }[] }
    ).offers[0]?.plans;
    expect(plans?.find((p) => p.code === "flex-bb")?.nightlyPaisa).toEqual([1_250_000, 1_500_000]);

    await t.ctx.prisma.rateOverride.update({
      where: { ratePlanId_date: { ratePlanId: plan.id, date: new Date("2026-04-11T00:00:00Z") } },
      data: { closed: true },
    });
    const closed = await request(t.app)
      .get("/v1/availability")
      .query({ checkIn: "2026-04-10", checkOut: "2026-04-12" });
    const cp = (closed.body as { offers: { plans: { code: string; unavailableReason: string | null }[] }[] }).offers[0]
      ?.plans;
    expect(cp?.find((p) => p.code === "flex-bb")?.unavailableReason).toContain("2026-04-11");

    const oneNight = await request(t.app)
      .get("/v1/availability")
      .query({ checkIn: "2026-04-10", checkOut: "2026-04-11" });
    const op = (oneNight.body as { offers: { plans: { code: string; unavailableReason: string | null }[] }[] })
      .offers[0]?.plans;
    expect(op?.find((p) => p.code === "nonref")?.unavailableReason).toBe("Minimum stay is 2 nights.");
  });

  it("rejects past dates, reversed dates and stays over 30 nights with field errors", async () => {
    await fixture();
    for (const [q, path] of [
      [{ checkIn: "2026-03-14", checkOut: "2026-03-16" }, "checkIn"],
      [{ checkIn: "2026-04-12", checkOut: "2026-04-10" }, "checkOut"],
      [{ checkIn: "2026-04-01", checkOut: "2026-05-15" }, "checkOut"],
    ] as const) {
      const res = await request(t.app).get("/v1/availability").query(q);
      expect(res.status).toBe(400);
      expect(err(res).details[0]?.path).toBe(path);
    }
  });

  it("says when guests don't fit the rooms asked for", async () => {
    await fixture();
    const res = await request(t.app)
      .get("/v1/availability")
      .query({ checkIn: "2026-04-10", checkOut: "2026-04-12", adults: 3, rooms: 1 });
    expect((res.body as { offers: { fits: boolean }[] }).offers[0]?.fits).toBe(false);
  });
});

/* ───────────────────────── Holds ───────────────────────── */

describe("POST /v1/bookings/hold", () => {
  it("holds one room for every night for 15 minutes", async () => {
    await fixture();
    const res = await hold();
    expect(res.status).toBe(201);
    const v = view(res);
    expect(v.ref).toMatch(/^YLM-[2-9A-HJ-NP-Z]{5}$/);
    expect(v.status).toBe("HOLD");
    expect(v.totalPaisa).toBe(3_107_500);
    expect(v.holdExpiresAt).toBe(new Date(START.getTime() + 15 * 60_000).toISOString());
    const nights = await nightsOf(v.ref);
    expect(nights).toHaveLength(2);
    expect(new Set(nights.map((n) => n.roomId)).size).toBe(1);
  });

  it("needs an Idempotency-Key, and a retried request returns the same booking", async () => {
    await fixture();
    const none = await request(t.app).post("/v1/bookings/hold").send({ stay: stay() });
    expect(none.status).toBe(400);
    const k = key();
    const [a, b] = await Promise.all([hold({ stay: stay() }, k), hold({ stay: stay() }, k)]);
    expect([a.status, b.status].sort()).toEqual([201, 201]);
    expect(view(a).ref).toBe(view(b).ref);
    expect(await t.ctx.prisma.booking.count()).toBe(1);
    expect(await t.ctx.prisma.roomNight.count()).toBe(2);
  });

  it("20 guests racing for the last room: exactly one wins, nobody is double-booked", async () => {
    await fixture(1);
    const results = await Promise.all(Array.from({ length: 20 }, () => hold()));
    const statuses = results.map((r) => r.status);
    expect(statuses.filter((s) => s === 201)).toHaveLength(1);
    expect(statuses.filter((s) => s === 409)).toHaveLength(19);
    for (const r of results.filter((x) => x.status === 409)) expect(err(r).code).toBe("ROOM_UNAVAILABLE");
    expect(await t.ctx.prisma.roomNight.count()).toBe(2);
    // Losers leave nothing behind.
    expect(await t.ctx.prisma.booking.count()).toBe(1);
  });

  it("10 guests racing for 3 rooms: exactly 3 win, each on a different room", async () => {
    await fixture(3);
    const results = await Promise.all(Array.from({ length: 10 }, () => hold()));
    expect(results.filter((r) => r.status === 201)).toHaveLength(3);
    const nights = await t.ctx.prisma.roomNight.findMany();
    expect(nights).toHaveLength(6);
    expect(new Set(nights.map((n) => n.roomId)).size).toBe(3);
  });

  it("overlapping stays compete; back-to-back stays share the room", async () => {
    await fixture(1);
    expect((await hold()).status).toBe(201);
    expect((await hold({ stay: stay({ checkIn: "2026-04-11", checkOut: "2026-04-13" }) })).status).toBe(409);
    // Check-out day of one stay is the check-in day of the next.
    expect((await hold({ stay: stay({ checkIn: "2026-04-12", checkOut: "2026-04-14" }) })).status).toBe(201);
  });

  it("an expired hold frees the room for the next guest even before the worker runs", async () => {
    await fixture(1);
    expect((await hold()).status).toBe(201);
    advance(16);
    expect((await hold()).status).toBe(201);
    expect(await t.ctx.prisma.roomNight.count()).toBe(2);
  });

  it("rejects too many guests for the rooms, closed dates and unknown rates with field errors", async () => {
    await fixture();
    const tooMany = await hold({ stay: stay({ adults: 3 }) });
    expect(tooMany.status).toBe(400);
    expect(err(tooMany).details[0]?.path).toBe("stay.rooms");
    const badPlan = await hold({ stay: stay({ ratePlan: "nope" }) });
    expect(err(badPlan).details[0]?.path).toBe("stay.ratePlan");
    const minStay = await hold({ stay: stay({ ratePlan: "nonref", checkOut: "2026-04-11" }) });
    expect(err(minStay).details[0]?.path).toBe("stay.checkOut");
  });

  it("applies a valid promo code and refuses an invalid one", async () => {
    await fixture();
    await t.ctx.prisma.promoCode.create({
      data: {
        code: "TEA10",
        percentOff: 10,
        validFrom: new Date("2026-01-01"),
        validTo: new Date("2026-12-31"),
        maxUses: 1,
      },
    });
    const ok = await hold({ stay: stay(), promo: "tea10" });
    expect(ok.status).toBe(201);
    // 25,000 − 2,500 = 22,500 + 10 % + 13 % = 27,967.50
    expect(view(ok).totalPaisa).toBe(2_796_750);
    const bad = await hold({ stay: stay(), promo: "NOPE" });
    expect(bad.status).toBe(400);
    expect(err(bad).code).toBe("PROMO_INVALID");
  });
});

/* ───────────────────────── Payments ───────────────────────── */

describe("checkout + gateways", () => {
  it("Khalti: pays, verifies with lookup, confirms the booking and emails guest + staff", async () => {
    await fixture();
    const v = view(await hold());
    const co = await checkout(v, "KHALTI");
    expect(co.status).toBe(200);
    expect((co.body as { kind: string }).kind).toBe("redirect");
    const { location, returnUrl } = await payAtGateway(co.body as { kind: string; url: string });
    expect(returnUrl.pathname).toBe("/v1/payments/khalti/return");
    expect(location).toBe(`http://localhost:3000/book/confirmation?ref=${v.ref}&token=${v.token}&result=paid`);
    const b = await booking(v.ref);
    expect(b.status).toBe("CONFIRMED");
    expect(b.payments.map((p) => [p.provider, p.status, p.amountPaisa])).toEqual([["KHALTI", "PAID", 3_107_500]]);
    expect((await nightsOf(v.ref)).every((n) => n.holdExpiresAt === null)).toBe(true);
    expect(t.mail.jobs.map((j) => [j.template, j.to])).toEqual([
      ["bookingConfirmed", "asha@example.com"],
      ["bookingAlert", "staff@yolmohotel.test"],
    ]);
  });

  it("a second callback for a PAID payment changes nothing and sends no second email", async () => {
    await fixture();
    const v = view(await hold());
    const co = await checkout(v, "KHALTI");
    const { returnUrl } = await payAtGateway(co.body as { kind: string; url: string });
    const again = await request(t.app).get(`${returnUrl.pathname}${returnUrl.search}`);
    expect(again.status).toBe(303);
    expect(String(again.headers.location)).toContain("result=paid");
    expect(t.mail.jobs).toHaveLength(2);
  });

  it("an amount mismatch is never confirmed", async () => {
    await fixture();
    const v = view(await hold());
    const co = await checkout(v, "KHALTI");
    gw.tamper.khaltiAmountDelta = -100_000;
    const { location } = await payAtGateway(co.body as { kind: string; url: string });
    expect(location).toContain("result=failed");
    const b = await booking(v.ref);
    expect(b.status).toBe("PENDING_PAYMENT");
    expect(b.payments[0]?.status).toBe("FAILED");
    expect(t.mail.jobs).toHaveLength(0);
  });

  it("forged return parameters alone confirm nothing (status comes from the lookup API)", async () => {
    await fixture();
    const v = view(await hold());
    const co = await checkout(v, "KHALTI");
    const pidx = new URL((co.body as { url: string }).url).pathname.split("/").pop() ?? "";
    // The guest never paid, but crafts the success URL by hand:
    const res = await request(t.app).get("/v1/payments/khalti/return").query({ pidx, status: "Completed" });
    expect(String(res.headers.location)).toContain("result=pending");
    expect((await booking(v.ref)).status).toBe("PENDING_PAYMENT");
  });

  it("a cancelled Khalti payment keeps the hold so the guest can try again", async () => {
    await fixture();
    const v = view(await hold());
    const co = await checkout(v, "KHALTI");
    const { location } = await payAtGateway(co.body as { kind: string; url: string }, "cancel");
    expect(location).toContain("result=failed");
    const retry = await checkout(v, "CARD");
    expect(retry.status).toBe(200);
    await payAtGateway(retry.body as { kind: string; url: string });
    expect((await booking(v.ref)).status).toBe("CONFIRMED");
  });

  it("eSewa: signed form, signed return data, status API, confirmed", async () => {
    await fixture();
    const v = view(await hold());
    const co = await checkout(v, "ESEWA");
    const r = co.body as { kind: string; action: string; fields: Record<string, string> };
    expect(r.kind).toBe("form");
    expect(r.fields.total_amount).toBe("31075");
    expect(r.fields.transaction_uuid).toBeTruthy();
    const { location } = await payAtGateway(r);
    expect(location).toContain("result=paid");
    expect((await booking(v.ref)).status).toBe("CONFIRMED");
  });

  it("eSewa: tampered return data is rejected", async () => {
    await fixture();
    const v = view(await hold());
    const co = await checkout(v, "ESEWA");
    const r = co.body as { fields: Record<string, string> };
    const forged = Buffer.from(
      JSON.stringify({
        transaction_code: "X",
        status: "COMPLETE",
        total_amount: "31075.0",
        transaction_uuid: r.fields.transaction_uuid,
        product_code: "EPAYTEST",
        signed_field_names: "transaction_code,status,total_amount,transaction_uuid,product_code,signed_field_names",
        signature: "not-a-real-signature",
      }),
    ).toString("base64");
    const res = await request(t.app).get("/v1/payments/esewa/return").query({ data: forged });
    expect(String(res.headers.location)).toContain("result=failed");
    expect((await booking(v.ref)).status).toBe("PENDING_PAYMENT");
  });

  it("eSewa: cancelling at eSewa lands on the failure URL", async () => {
    await fixture();
    const v = view(await hold());
    const co = await checkout(v, "ESEWA");
    const r = co.body as { kind: string; action: string; fields: Record<string, string> };
    const res = await fetch(r.action, { method: "POST", body: new URLSearchParams(r.fields) });
    expect(res.status).toBe(200);
    const back = await fetch(`${gw.url}/esewa/pay/${r.fields.transaction_uuid ?? ""}/cancel`, {
      method: "POST",
      redirect: "manual",
    });
    const ourReturn = new URL(back.headers.get("location") ?? "");
    const final = await request(t.app).get(ourReturn.pathname);
    expect(String(final.headers.location)).toContain("result=failed");
  });

  it("double-clicking Pay returns the same payment page and creates one payment", async () => {
    await fixture();
    const v = view(await hold());
    const k = key();
    const a = await checkout(v, "KHALTI", k);
    const b = await checkout(v, "KHALTI", k);
    expect(b.body).toEqual(a.body);
    expect(await t.ctx.prisma.payment.count()).toBe(1);
  });

  it("checkout after the hold has expired says so", async () => {
    await fixture();
    const v = view(await hold());
    advance(16);
    const res = await checkout(v, "KHALTI");
    expect(res.status).toBe(409);
    expect(err(res).code).toBe("HOLD_EXPIRED");
  });

  it("a gateway outage is a clear 503, and the hold survives", async () => {
    await fixture();
    const v = view(await hold());
    gw.tamper.down = true;
    const res = await checkout(v, "KHALTI");
    expect(res.status).toBe(503);
    expect(err(res).code).toBe("PAYMENT_UNAVAILABLE");
    gw.tamper.down = false;
    expect((await checkout(v, "KHALTI")).status).toBe(200);
  });

  it("a 100 % promo confirms without a payment", async () => {
    await fixture();
    await t.ctx.prisma.promoCode.create({
      data: { code: "FREE", percentOff: 100, validFrom: new Date("2026-01-01"), validTo: new Date("2026-12-31") },
    });
    const v = view(await hold({ stay: stay(), promo: "FREE" }));
    expect(v.totalPaisa).toBe(0);
    const res = await checkout(v, "KHALTI");
    expect(res.body).toEqual({ kind: "confirmed" });
    expect((await booking(v.ref)).status).toBe("CONFIRMED");
    expect((await t.ctx.prisma.promoCode.findFirstOrThrow()).used).toBe(1);
  });

  it("lists only configured payment methods", async () => {
    const res = await request(t.app).get("/v1/payments/providers");
    expect(res.body).toEqual({ providers: ["KHALTI", "ESEWA", "CARD"] });
  });
});

/* ───────────────────────── Expiry + late payments ───────────────────────── */

describe("hold expiry", () => {
  it("the worker expires unpaid holds and releases rooms and seats (idempotently)", async () => {
    const f = await fixture(1, 4);
    const v = view(await hold({ stay: stay(), experiences: [{ slotId: f.slotId, guests: 3 }] }));
    expect((await t.ctx.prisma.experienceSlot.findUniqueOrThrow({ where: { id: f.slotId } })).booked).toBe(3);
    const { bookingsService } = await import("../../src/modules/bookings/service");
    const s = bookingsService(t.ctx);
    advance(5);
    expect(await s.expireHolds()).toBe(0);
    advance(11);
    expect(await s.expireHolds()).toBe(1);
    expect(await s.expireHolds()).toBe(0);
    expect((await booking(v.ref)).status).toBe("EXPIRED");
    expect(await t.ctx.prisma.roomNight.count()).toBe(0);
    expect((await t.ctx.prisma.experienceSlot.findUniqueOrThrow({ where: { id: f.slotId } })).booked).toBe(0);
  });

  it("a payment that arrives after expiry re-claims the same room if it's still free", async () => {
    await fixture(1);
    const v = view(await hold());
    const co = await checkout(v, "KHALTI");
    advance(20);
    const { bookingsService } = await import("../../src/modules/bookings/service");
    await bookingsService(t.ctx).expireHolds();
    const { location } = await payAtGateway(co.body as { kind: string; url: string });
    expect(location).toContain("result=paid");
    expect((await booking(v.ref)).status).toBe("CONFIRMED");
    expect(await nightsOf(v.ref)).toHaveLength(2);
  });

  it("a late payment for a room someone else has taken goes to NEEDS_ATTENTION and alerts staff", async () => {
    await fixture(1);
    const v = view(await hold());
    const co = await checkout(v, "KHALTI");
    advance(20);
    const other = view(await hold());
    expect(other.status).toBe("HOLD");
    const { location } = await payAtGateway(co.body as { kind: string; url: string });
    expect(location).toContain("result=paid");
    const b = await booking(v.ref);
    expect(b.status).toBe("NEEDS_ATTENTION");
    expect(b.payments[0]?.status).toBe("PAID");
    expect(await nightsOf(v.ref)).toHaveLength(0);
    expect(t.mail.jobs.map((j) => j.template)).toEqual(["bookingAlert"]);
    expect((t.mail.jobs[0]?.data as { reason: string }).reason).toBe("needs-attention");
  });
});

/* ───────────────────────── Experiences ───────────────────────── */

describe("experience places", () => {
  it("lists sessions with places left", async () => {
    const f = await fixture(1, 8);
    await hold({ experiences: [{ slotId: f.slotId, guests: 3 }] });
    const res = await request(t.app).get("/v1/experiences/tea-tasting/slots").query({ from: "2026-04-01", days: 30 });
    expect(res.status).toBe(200);
    expect(res.body).toEqual([{ id: f.slotId, startsAt: "2026-04-11T04:15:00.000Z", capacity: 8, left: 5 }]);
  });

  it("5 parties of 3 racing for 8 places: only 2 get in, capacity is never exceeded", async () => {
    const f = await fixture(1, 8);
    const results = await Promise.all(
      Array.from({ length: 5 }, () => hold({ experiences: [{ slotId: f.slotId, guests: 3 }] })),
    );
    expect(results.filter((r) => r.status === 201)).toHaveLength(2);
    for (const r of results.filter((x) => x.status === 409)) expect(err(r).code).toBe("SLOT_FULL");
    expect((await t.ctx.prisma.experienceSlot.findUniqueOrThrow({ where: { id: f.slotId } })).booked).toBe(6);
  });

  it("an experience-only booking can be paid by card", async () => {
    const f = await fixture();
    const v = view(await hold({ experiences: [{ slotId: f.slotId, guests: 2 }] }));
    // 3,000 + 10 % + 13 % = 3,729
    expect(v.totalPaisa).toBe(372_900);
    const co = await checkout(v, "CARD");
    await payAtGateway(co.body as { kind: string; url: string });
    expect((await booking(v.ref)).status).toBe("CONFIRMED");
  });

  it("refuses sessions starting within 2 hours", async () => {
    const f = await fixture();
    clock = new Date("2026-04-11T03:00:00Z");
    const res = await hold({ experiences: [{ slotId: f.slotId, guests: 1 }] });
    expect(res.status).toBe(400);
    expect(err(res).details[0]?.path).toBe("experiences.0.slotId");
  });
});

/* ───────────────────────── Manage + cancel ───────────────────────── */

async function confirmedBooking(body: Record<string, unknown> = { stay: stay() }) {
  const v = view(await hold(body));
  const co = await checkout(v, "KHALTI");
  await payAtGateway(co.body as { kind: string; url: string });
  t.mail.jobs.length = 0;
  return v;
}

describe("manage booking", () => {
  it("shows the booking only with the right link token", async () => {
    await fixture();
    const v = await confirmedBooking();
    const ok = await request(t.app).get(`/v1/bookings/${v.ref}`).query({ token: v.token });
    expect(ok.status).toBe(200);
    expect(view(ok).paidPaisa).toBe(3_107_500);
    const wrong = await request(t.app)
      .get(`/v1/bookings/${v.ref}`)
      .query({ token: bookingToken(v.ref, "another-secret-that-is-long-enough") });
    expect(wrong.status).toBe(404);
  });

  it("cancelling before the deadline records a full refund and emails the guest", async () => {
    await fixture();
    const v = await confirmedBooking();
    const res = await request(t.app).post(`/v1/bookings/${v.ref}/cancel`).send({ token: v.token });
    expect(res.status).toBe(200);
    expect(view(res).status).toBe("CANCELLED");
    expect(view(res).refundPaisa).toBe(3_107_500);
    expect(await nightsOf(v.ref)).toHaveLength(0);
    expect(t.mail.jobs.map((j) => j.template)).toEqual(["bookingCancelled", "bookingAlert"]);
  });

  it("cancelling after the free-cancellation deadline refunds nothing", async () => {
    await fixture();
    const v = await confirmedBooking();
    // Deadline: 7 April 14:00 Nepal time (08:15 UTC). One minute later:
    clock = new Date("2026-04-07T08:16:00Z");
    const res = await request(t.app).post(`/v1/bookings/${v.ref}/cancel`).send({ token: v.token });
    expect(view(res).status).toBe("CANCELLED");
    expect(view(res).refundPaisa).toBe(0);
  });

  it("the free-cancellation deadline is exact to the minute (Nepal time)", async () => {
    await fixture();
    const v = await confirmedBooking();
    clock = new Date("2026-04-07T08:14:00Z");
    const before = await request(t.app).get(`/v1/bookings/${v.ref}`).query({ token: v.token });
    expect(view(before).cancellation.refundable).toBe(true);
    clock = new Date("2026-04-07T08:15:00Z");
    const at = await request(t.app).get(`/v1/bookings/${v.ref}`).query({ token: v.token });
    expect(view(at).cancellation.refundable).toBe(false);
  });

  it("non-refundable rates can be cancelled but refund nothing", async () => {
    await fixture();
    const v = await confirmedBooking({ stay: stay({ ratePlan: "nonref" }) });
    const res = await request(t.app).post(`/v1/bookings/${v.ref}/cancel`).send({ token: v.token });
    expect(view(res).refundPaisa).toBe(0);
    expect(view(res).cancellation.freeUntil).toBeNull();
  });

  it("an unpaid hold can be released by the guest (back button)", async () => {
    await fixture(1);
    const v = view(await hold());
    const res = await request(t.app).post(`/v1/bookings/${v.ref}/cancel`).send({ token: v.token });
    expect(view(res).status).toBe("CANCELLED");
    expect(await t.ctx.prisma.roomNight.count()).toBe(0);
    expect((await hold()).status).toBe(201);
  });

  it("can't cancel after check-in time has passed", async () => {
    await fixture();
    const v = await confirmedBooking();
    clock = new Date("2026-04-10T09:00:00Z");
    const res = await request(t.app).post(`/v1/bookings/${v.ref}/cancel`).send({ token: v.token });
    expect(res.status).toBe(409);
    expect(err(res).code).toBe("NOT_CANCELLABLE");
  });
});

/* ───────────────────────── Edge cases ───────────────────────── */

describe("edge cases", () => {
  it("a Khalti payment still pending at return is confirmed later by the recheck", async () => {
    await fixture();
    const v = view(await hold());
    const co = await checkout(v, "KHALTI");
    const pidx = new URL((co.body as { url: string }).url).pathname.split("/").pop() ?? "";
    const pending = await request(t.app).get("/v1/payments/khalti/return").query({ pidx });
    expect(String(pending.headers.location)).toContain("result=pending");
    const txn = gw.khalti.get(pidx);
    if (txn) txn.status = "Completed"; // the wallet settles a moment later
    const res = await request(t.app).post(`/v1/bookings/${v.ref}/recheck`).send({ token: v.token });
    expect(view(res).status).toBe("CONFIRMED");
  });

  it("a second payment for an already confirmed booking alerts staff to refund it", async () => {
    await fixture();
    const v = view(await hold());
    const first = await checkout(v, "CARD");
    const second = await checkout(v, "KHALTI"); // guest opened two tabs
    await payAtGateway(second.body as { kind: string; url: string });
    t.mail.jobs.length = 0;
    // The first (cancelled on our side) card session is still payable at the gateway — and the guest pays it.
    const { location } = await payAtGateway(first.body as { kind: string; url: string });
    expect(location).toContain("result=paid");
    expect((await booking(v.ref)).payments.filter((p) => p.status === "PAID")).toHaveLength(2);
    expect(t.mail.jobs.map((j) => [j.template, (j.data as { reason?: string }).reason])).toEqual([
      ["bookingAlert", "duplicate-payment"],
    ]);
  });

  it("a late payment for experience places that have been taken goes to NEEDS_ATTENTION", async () => {
    const f = await fixture(1, 2);
    const v = view(await hold({ experiences: [{ slotId: f.slotId, guests: 2 }] }));
    const co = await checkout(v, "CARD");
    advance(20);
    const { bookingsService } = await import("../../src/modules/bookings/service");
    await bookingsService(t.ctx).expireHolds();
    expect((await hold({ experiences: [{ slotId: f.slotId, guests: 2 }] })).status).toBe(201);
    await payAtGateway(co.body as { kind: string; url: string });
    expect((await booking(v.ref)).status).toBe("NEEDS_ATTENTION");
    expect((await t.ctx.prisma.experienceSlot.findUniqueOrThrow({ where: { id: f.slotId } })).booked).toBe(2);
  });

  it("asks for fewer rooms when only some are free", async () => {
    await fixture(2);
    expect((await hold()).status).toBe(201);
    const res = await hold({ stay: stay({ rooms: 2, adults: 4 }) });
    expect(res.status).toBe(409);
    expect(err(res).message).toContain("Only 1 of these rooms");
  });

  it("refuses unknown rooms, closed dates, too many rooms, oversized and unavailable experience bookings", async () => {
    const f = await fixture();
    expect(err(await hold({ stay: stay({ roomType: "no-such-room" }) })).details[0]?.path).toBe("stay.roomType");
    expect(err(await hold({ stay: stay({ rooms: 9, adults: 9 }) })).details[0]?.path).toBe("stay.rooms");
    const plan = await t.ctx.prisma.ratePlan.findFirstOrThrow({ where: { code: "flex-bb" } });
    await t.ctx.prisma.rateOverride.create({
      data: { ratePlanId: plan.id, date: new Date("2026-04-11T00:00:00Z"), closed: true },
    });
    expect(err(await hold()).details[0]?.path).toBe("stay.checkIn");
    expect(err(await hold({ experiences: [{ slotId: f.slotId, guests: 7 }] })).details[0]?.path).toBe(
      "experiences.0.guests",
    );
    expect(err(await hold({ experiences: [{ slotId: "no-such-slot", guests: 1 }] })).details[0]?.path).toBe(
      "experiences.0.slotId",
    );
    expect((await request(t.app).get("/v1/experiences/no-such-thing/slots")).status).toBe(404);
  });

  it("promo codes: expired, used up, fixed amounts, and not for experience-only bookings", async () => {
    const f = await fixture();
    const p = t.ctx.prisma.promoCode;
    await p.create({
      data: { code: "OLD", percentOff: 10, validFrom: new Date("2025-01-01"), validTo: new Date("2025-12-31") },
    });
    await p.create({
      data: {
        code: "GONE",
        percentOff: 10,
        validFrom: new Date("2026-01-01"),
        validTo: new Date("2026-12-31"),
        maxUses: 1,
        used: 1,
      },
    });
    await p.create({
      data: {
        code: "FIVE",
        amountOffPaisa: 500_000,
        validFrom: new Date("2026-01-01"),
        validTo: new Date("2026-12-31"),
      },
    });
    const check = async (code: string) =>
      (await request(t.app).post("/v1/promo/validate").send({ code })).body as { valid: boolean; message: string };
    expect(await check("old")).toMatchObject({
      valid: false,
      message: "That code isn't valid for bookings made today.",
    });
    expect(await check("GONE")).toMatchObject({ valid: false, message: "That code has been fully used." });
    expect(await check("five")).toMatchObject({ valid: true, message: "NPR 5,000 off your stay." });
    expect(await check("nope")).toMatchObject({ valid: false });
    const res = await hold({ experiences: [{ slotId: f.slotId, guests: 1 }], promo: "FIVE" });
    expect(err(res).code).toBe("PROMO_INVALID");
  });

  it("a booking made in Nepali gets Nepali emails and a /ne manage link", async () => {
    await fixture();
    const v = view(await hold({ stay: stay(), locale: "ne" }));
    const co = await checkout(v, "KHALTI");
    const { location } = await payAtGateway(co.body as { kind: string; url: string });
    expect(location).toContain("http://localhost:3000/ne/book/confirmation");
    const guestMail = t.mail.jobs.find((j) => j.template === "bookingConfirmed");
    expect(guestMail?.locale).toBe("ne");
    expect((guestMail?.data as { manageUrl: string }).manageUrl).toContain("/ne/my-booking/");
    expect((guestMail?.data as { room: string }).room).toContain("बगैंचा कोठा");
  });

  it("checkout for a paid booking says it's confirmed; an unconfigured method is a field error", async () => {
    await fixture();
    const v = await (async () => {
      const h = view(await hold());
      const co = await checkout(h, "KHALTI");
      await payAtGateway(co.body as { kind: string; url: string });
      return h;
    })();
    expect((await checkout(v, "CARD")).body).toEqual({ kind: "confirmed" });
    const noCard = makeTestApp({ FORM_RATE_LIMIT_PER_HOUR: "1000" }, () => clock);
    const h2 = view(
      await request(noCard.app).post("/v1/bookings/hold").set("Idempotency-Key", key()).send({ stay: stay() }),
    );
    const res = await request(noCard.app)
      .post(`/v1/bookings/${h2.ref}/checkout`)
      .set("Idempotency-Key", key())
      .send({ token: h2.token, provider: "CARD", guest });
    expect(err(res).details[0]?.path).toBe("provider");
  });

  it("unknown booking refs are 404 even with a well-formed token", async () => {
    const ref = "YLM-ZZZZZ";
    const res = await request(t.app)
      .get(`/v1/bookings/${ref}`)
      .query({ token: bookingToken(ref, process.env.JWT_REFRESH_SECRET ?? "") });
    expect(res.status).toBe(404);
  });
});
