import request from "supertest";
import { beforeEach, describe, expect, it } from "vitest";
import { seed } from "../../src/seed/seed";
import { json, makeTestApp, resetDb, rows } from "../helpers/app";

let t: ReturnType<typeof makeTestApp>;
beforeEach(async () => {
  t = makeTestApp();
  await resetDb(t.ctx);
});

const opts = { ownerEmail: "Owner@YolmoHotel.test", ownerPassword: "a real owner passphrase" };

describe("seed", () => {
  it("fills a fresh database and the public API serves it", async () => {
    const report = await seed(t.ctx.prisma, t.ctx.hasher, opts);
    expect(report).toEqual({ roomTypes: 3, rooms: 9, experiences: 8, faqs: 5, ownerCreated: true, demoSlots: 0 });
    // No experience sessions unless explicitly asked for (real times come from staff).
    expect(await t.ctx.prisma.experienceSlot.count()).toBe(0);
    expect(
      (json(await request(t.app).get("/v1/rooms")) as { data: { slug: string }[] }).data.map((r) => r.slug),
    ).toEqual(["garden-room", "terrace-room", "kanchenjunga-suite"]);
    expect(rows(await request(t.app).get("/v1/experiences"))).toHaveLength(8);
    const faqs = rows(await request(t.app).get("/v1/faqs"));
    expect(faqs.map((f) => f.question)).toEqual(
      expect.arrayContaining(["What makes Yolmo Hotel unique?", "What are the best experiences at Yolmo Hotel?"]),
    );
    expect(
      (json(await request(t.app).get("/v1/content/home")) as { blocks: Record<string, unknown> }).blocks["hero.title"],
    ).toBe("Wake up above the tea gardens of Ilam.");
    const login = await request(t.app)
      .post("/v1/auth/login")
      .send({ email: "owner@yolmohotel.test", password: opts.ownerPassword });
    expect((json(login) as { user: { role: string } }).user.role).toBe("OWNER");
  });

  it("is idempotent", async () => {
    await seed(t.ctx.prisma, t.ctx.hasher, opts);
    const second = await seed(t.ctx.prisma, t.ctx.hasher, opts);
    expect(second.ownerCreated).toBe(false);
    expect(await t.ctx.prisma.room.count()).toBe(9);
    expect(await t.ctx.prisma.faq.count()).toBe(5);
    expect(await t.ctx.prisma.ratePlan.count()).toBe(3);
  });

  it("creates demo sessions only when asked (dev/E2E), twice a day, without duplicates", async () => {
    const demo = { ...opts, demoSlots: { from: new Date("2026-03-15T00:00:00Z"), days: 3 } };
    expect((await seed(t.ctx.prisma, t.ctx.hasher, demo)).demoSlots).toBe(8 * 3 * 2);
    expect((await seed(t.ctx.prisma, t.ctx.hasher, demo)).demoSlots).toBe(0);
    const first = await t.ctx.prisma.experienceSlot.findFirstOrThrow({ orderBy: { startsAt: "asc" } });
    expect(first.startsAt.toISOString()).toBe("2026-03-15T04:15:00.000Z"); // 10:00 Nepal time
  });

  it("never invents facts: unconfirmed text is marked [[TODO]]", async () => {
    await seed(t.ctx.prisma, t.ctx.hasher, opts);
    const exp = await t.ctx.prisma.experience.findFirstOrThrow();
    expect(JSON.stringify(exp.body)).toContain("[[TODO");
    const faq = await t.ctx.prisma.faq.findFirstOrThrow();
    expect(JSON.stringify(faq.answer)).toContain("[[TODO");
  });

  it("refuses a placeholder or short owner password", async () => {
    await expect(seed(t.ctx.prisma, t.ctx.hasher, { ...opts, ownerPassword: "change-me" })).rejects.toThrow(
      /12\+ characters/,
    );
  });
});
