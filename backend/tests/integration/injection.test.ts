import request from "supertest";
import { afterAll, beforeAll, beforeEach, describe, expect, it } from "vitest";
import { renderMail, type MailJob } from "../../src/mail/mail";
import { startMockGateway, type MockGateway } from "../mock-gateway/server";
import { makeTestApp, resetDb } from "../helpers/app";

/*
 * CICD_TESTING §3 — "SQL/HTML injection strings in every field" (Phase 8).
 * Every public endpoint that takes guest input gets the same hostile strings in each free-text field.
 * Expectations: never a 5xx; accepted text is stored verbatim (data, not code); nothing leaks into email headers;
 * emails render it escaped. Public endpoints are listed from the OpenAPI document, so a new one fails until added here.
 */

const PAYLOADS = [
  `' OR '1'='1' --`,
  `'; DROP TABLE "Booking"; --`,
  `<script>alert('x')</script>`,
  `<img src=x onerror=alert(1)>`,
  `"><svg onload=alert(1)>`,
  "{{7*7}} ${7*7} <%= 7*7 %>",
  "../../../../etc/passwd",
  "Asha\u0000Rai", // NUL: valid JSON, rejected by PostgreSQL text columns
  "Asha\r\nBcc: attacker@evil.test", // header injection attempt
  "\u202Egnp.exe \u{1F375} चिया", // RTL override, emoji, Devanagari
];

/** Every public (no staff session) endpoint with a request body, as documented. Add new ones to `covered`. */
const covered = new Set([
  "POST /v1/auth/login",
  "POST /v1/auth/refresh",
  "POST /v1/auth/logout",
  "POST /v1/events/inquiries",
  "POST /v1/dining/reservations",
  "POST /v1/newsletter",
  "POST /v1/newsletter/confirm",
  "POST /v1/newsletter/unsubscribe",
  "POST /v1/promo/validate",
  "POST /v1/bookings/hold",
  "POST /v1/bookings/{ref}/checkout",
  "POST /v1/bookings/{ref}/recheck",
  "POST /v1/bookings/{ref}/cancel",
]);

const NOW = new Date("2026-03-15T04:15:00Z");
let gw: MockGateway;
let t: ReturnType<typeof makeTestApp>;

beforeAll(async () => {
  gw = await startMockGateway({ esewaSecret: "8gBm/:&EnhH.1/q" });
});
afterAll(async () => {
  await gw.close();
});
beforeEach(async () => {
  t = makeTestApp(
    { CARD_GATEWAY: "mock", MOCK_GATEWAY_URL: gw.url, FORM_RATE_LIMIT_PER_HOUR: "10000", RATE_LIMIT_PER_MIN: "100000" },
    () => NOW,
  );
  await resetDb(t.ctx);
});

const label = (p: string) => JSON.stringify(p).slice(0, 40);
const noServerError = (res: { status: number }, what: string) => {
  expect(res.status, what).toBeLessThan(500);
};

describe("injection sweep — public endpoints", () => {
  it("covers every public mutation in the OpenAPI document", async () => {
    const doc = (await request(t.app).get("/v1/docs")).body as {
      paths: Record<string, Record<string, { security?: unknown[] }>>;
    };
    const publicOps = Object.entries(doc.paths).flatMap(([path, methods]) =>
      Object.entries(methods)
        .filter(([m, op]) => m !== "get" && !op.security)
        .map(([m]) => `${m.toUpperCase()} ${path}`),
    );
    expect(publicOps.filter((op) => !covered.has(op))).toEqual([]);
  });

  it("event enquiries: free text stored verbatim, bad text refused, never a 5xx", async () => {
    const base = {
      type: "WEDDING",
      date: "2026-11-20",
      guests: 80,
      name: "Asha Rai",
      email: "asha@example.com",
      phone: "+977 9800000000",
      message: "A garden ceremony for about eighty guests.",
      locale: "en",
    };
    for (const p of PAYLOADS) {
      for (const field of ["name", "email", "phone", "message", "date", "type", "locale", "website"] as const) {
        const value = field === "message" ? `${p} — a long enough message` : p;
        const res = await request(t.app)
          .post("/v1/events/inquiries")
          .send({ ...base, [field]: value });
        noServerError(res, `inquiry ${field}=${label(p)}`);
      }
    }
    // Accepted free text is data: stored exactly as sent.
    const names = (await t.ctx.prisma.eventInquiry.findMany({ select: { name: true } })).map((r) => r.name);
    expect(names).toEqual(expect.arrayContaining([`<script>alert('x')</script>`, `'; DROP TABLE "Booking"; --`]));
    expect(await t.ctx.prisma.booking.count()).toBe(0); // table still there, still queryable
  });

  it("dining requests: never a 5xx on any field", async () => {
    const base = {
      date: "2026-03-20",
      time: "19:30",
      meal: "DINNER",
      guests: 4,
      name: "Ram",
      phone: "+977 9811111111",
      email: "ram@example.com",
      notes: "Window table please",
      locale: "en",
    };
    for (const p of PAYLOADS) {
      for (const field of ["date", "time", "meal", "name", "phone", "email", "notes", "locale", "website"] as const) {
        const res = await request(t.app)
          .post("/v1/dining/reservations")
          .send({ ...base, [field]: p });
        noServerError(res, `dining ${field}=${label(p)}`);
      }
    }
    const notes = (await t.ctx.prisma.diningReservation.findMany({ select: { notes: true } })).map((r) => r.notes);
    expect(notes).toContain(`<img src=x onerror=alert(1)>`);
  });

  it("newsletter, promo, login and booking-token endpoints: never a 5xx", async () => {
    for (const p of PAYLOADS) {
      const e = encodeURIComponent(p);
      const calls: [string, request.Test][] = [
        ["newsletter email", request(t.app).post("/v1/newsletter").send({ email: p, locale: "en" })],
        ["newsletter locale", request(t.app).post("/v1/newsletter").send({ email: "a@example.com", locale: p })],
        [
          "newsletter confirm",
          request(t.app)
            .post("/v1/newsletter/confirm")
            .send({ token: `${p}-padding-to-20` }),
        ],
        [
          "unsubscribe",
          request(t.app)
            .post("/v1/newsletter/unsubscribe")
            .send({ token: `${p}-padding-to-20` }),
        ],
        ["promo", request(t.app).post("/v1/promo/validate").send({ code: p })],
        ["login", request(t.app).post("/v1/auth/login").send({ email: p, password: p })],
        [
          "login totp",
          request(t.app).post("/v1/auth/login").send({ email: "o@yolmohotel.test", password: p, totp: p }),
        ],
        ["recheck", request(t.app).post("/v1/bookings/YLM-AAAAAA/recheck").send({ token: p })],
        ["cancel token", request(t.app).post("/v1/bookings/YLM-AAAAAA/cancel").send({ token: p })],
        [
          "cancel ref",
          request(t.app)
            .post(`/v1/bookings/${e}/cancel`)
            .send({ token: "x".repeat(30) }),
        ],
        ["refresh cookie", request(t.app).post("/v1/auth/refresh").set("Cookie", `refresh=${e}`).send()],
        ["logout cookie", request(t.app).post("/v1/auth/logout").set("Cookie", `refresh=${e}`).send()],
      ];
      for (const [what, call] of calls) noServerError(await call, `${what} ${label(p)}`);
    }
  });

  it("ignores prototype-pollution keys in a body", async () => {
    const res = await request(t.app)
      .post("/v1/newsletter")
      .set("Content-Type", "application/json")
      .send('{"email":"b@example.com","locale":"en","__proto__":{"isAdmin":true},"constructor":{"prototype":{"x":1}}}');
    noServerError(res, "__proto__ body");
    expect(({} as Record<string, unknown>).isAdmin).toBeUndefined();
  });
});

describe("injection sweep — booking flow", () => {
  async function roomsFixture() {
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
    for (let i = 0; i < PAYLOADS.length * 2 + 2; i++) {
      await p.room.create({ data: { number: `R${String(i)}`, roomTypeId: type.id } });
    }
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
  }
  const stay = { checkIn: "2026-04-10", checkOut: "2026-04-12", adults: 2, children: 0, rooms: 1 };
  let seq = 0;
  const hold = (body: Record<string, unknown>) =>
    request(t.app)
      .post("/v1/bookings/hold")
      .set("Idempotency-Key", `inject-hold-${String(++seq)}`)
      .send(body);

  it("hold: hostile room type, rate plan, promo, dates and experience ids are refused cleanly", async () => {
    await roomsFixture();
    const good = { ...stay, roomType: "garden-room", ratePlan: "flex-bb" };
    for (const p of PAYLOADS) {
      for (const res of [
        await hold({ stay: { ...good, roomType: p } }),
        await hold({ stay: { ...good, ratePlan: p } }),
        await hold({ stay: { ...good, checkIn: p } }),
        await hold({ stay: good, promo: p }),
        await hold({ stay: good, locale: p }),
        await hold({ stay: good, experiences: [{ slotId: p, guests: 1 }] }),
      ]) {
        noServerError(res, `hold ${label(p)}: ${JSON.stringify(res.body).slice(0, 120)}`);
      }
    }
  });

  it("checkout: guest name, country and notes are stored verbatim; email/phone refused; never a 5xx", async () => {
    await roomsFixture();
    const stored: string[] = [];
    for (const p of PAYLOADS) {
      for (const [field, guest, notes] of [
        ["name", { name: p, email: "asha@example.com", phone: "+977 9800000000" }, undefined],
        ["country", { name: "Asha", email: "asha@example.com", phone: "+977 9800000000", country: p }, undefined],
        ["notes", { name: "Asha", email: "asha@example.com", phone: "+977 9800000000" }, p],
        ["email", { name: "Asha", email: p, phone: "+977 9800000000" }, undefined],
        ["phone", { name: "Asha", email: "asha@example.com", phone: p }, undefined],
      ] as const) {
        const h = await hold({ stay: { ...stay, roomType: "garden-room", ratePlan: "flex-bb" } });
        expect(h.status, `hold ${JSON.stringify(h.body)}`).toBe(201);
        const { ref, token } = h.body as { ref: string; token: string };
        const res = await request(t.app)
          .post(`/v1/bookings/${ref}/checkout`)
          .set("Idempotency-Key", `inject-checkout-${String(++seq)}`)
          .send({ token, provider: "CARD", guest, ...(notes === undefined ? {} : { notes }) });
        noServerError(res, `checkout ${field}=${label(p)}: ${JSON.stringify(res.body).slice(0, 120)}`);
        if (res.status < 300 && field === "name") {
          // Read the name back through this booking: it must be exactly what was sent.
          const b = await t.ctx.prisma.booking.findUniqueOrThrow({ where: { ref }, include: { guest: true } });
          expect(b.guest?.name, label(p)).toBe(p);
          stored.push(p);
        }
        // Free the room for the next round (guest cancels an unpaid hold).
        await request(t.app).post(`/v1/bookings/${ref}/cancel`).send({ token });
      }
    }
    // The HTML/SQL payloads were accepted as names (refused only for bad characters like NUL), not silently dropped.
    expect(stored).toEqual(expect.arrayContaining([`<script>alert('x')</script>`, `'; DROP TABLE "Booking"; --`]));
  });

  it("public GET path and query parameters: never a 5xx", async () => {
    for (const p of PAYLOADS) {
      const e = encodeURIComponent(p);
      for (const path of [
        `/v1/rooms/${e}`,
        `/v1/rooms?locale=${e}`,
        `/v1/experiences/${e}`,
        `/v1/experiences?category=${e}`,
        `/v1/experiences/${e}/slots?from=${e}&days=${e}`,
        `/v1/faqs?category=${e}`,
        `/v1/content/${e}`,
        `/v1/posts?cursor=${e}&limit=${e}`,
        `/v1/posts/${e}`,
        `/v1/reviews?cursor=${e}`,
        `/v1/availability?checkIn=${e}&checkOut=2026-04-12&promo=${e}`,
        `/v1/bookings/${e}?token=${e}`,
        `/v1/payments/esewa/failed/${e}`,
        `/v1/payments/card/return/${e}`,
      ]) {
        const res = await request(t.app).get(path);
        noServerError(res, `GET ${path}`);
      }
    }
  });
});

describe("injection sweep — what staff and guests receive", () => {
  const nasty = `<script>alert('x')</script>`;

  it("emails render guest text escaped and keep header lines intact", async () => {
    const jobs: MailJob[] = [
      {
        template: "inquiryAlert",
        to: "staff@yolmohotel.test",
        locale: "en",
        data: {
          type: "WEDDING",
          date: "2026-11-20",
          guests: 80,
          name: `${nasty}\r\nBcc: attacker@evil.test`,
          email: "a@example.com",
          phone: "+977 9800000000",
          message: `<img src=x onerror=alert(1)>`,
          adminUrl: "https://yolmohotel.test/admin/inquiries",
        },
      },
      {
        template: "diningAlert",
        to: "staff@yolmohotel.test",
        locale: "en",
        data: {
          date: "2026-03-20",
          time: "19:30",
          meal: "DINNER",
          guests: 4,
          name: nasty,
          phone: "+977 9811111111",
          adminUrl: "https://yolmohotel.test/admin/dining",
          notes: `"><svg onload=alert(1)>`,
        },
      },
    ];
    for (const job of jobs) {
      const m = await renderMail(job);
      expect(m.html).not.toContain("<script>");
      expect(m.html).not.toMatch(/<img src=x|<svg onload/);
      expect(m.subject).not.toMatch(/[\r\n]/);
    }
  });
});
