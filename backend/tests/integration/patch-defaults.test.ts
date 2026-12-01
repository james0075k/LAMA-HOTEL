import { beforeEach, describe, expect, it } from "vitest";
import { asRole, makeTestApp, resetDb } from "../helpers/app";

/* Regression: PATCH must change only the fields sent (partial() used to re-apply defaults and reset others). */

let t: ReturnType<typeof makeTestApp>;
beforeEach(async () => {
  t = makeTestApp();
  await resetDb(t.ctx);
});

describe("PATCH leaves unsent fields alone", () => {
  it("editing an FAQ's question keeps it hidden and in place", async () => {
    const { agent, csrf } = await asRole(t.ctx, t.app, "OWNER");
    const faq = await t.ctx.prisma.faq.create({
      data: { question: { en: "Q" }, answer: { en: "A" }, category: "stay", sortOrder: 40, published: false },
    });
    const res = await agent
      .patch(`/v1/admin/faqs/${faq.id}`)
      .set("x-csrf-token", csrf)
      .send({ question: { en: "Better Q" } });
    expect(res.status).toBe(200);
    expect(await t.ctx.prisma.faq.findUniqueOrThrow({ where: { id: faq.id } })).toMatchObject({
      sortOrder: 40,
      published: false,
    });
  });

  it("editing a room's notes keeps it out of order", async () => {
    const { agent, csrf } = await asRole(t.ctx, t.app, "OWNER");
    const type = await t.ctx.prisma.roomType.create({
      data: {
        slug: "garden-room",
        name: { en: "G" },
        summary: { en: "s" },
        description: { en: "d" },
        sizeM2: 20,
        maxAdults: 2,
        maxChildren: 1,
        bedType: "king",
        view: "garden",
        amenities: ["wifi"],
        baseRatePaisa: 100_000,
        sortOrder: 7,
        isActive: false,
      },
    });
    const room = await t.ctx.prisma.room.create({
      data: { number: "101", roomTypeId: type.id, status: "OUT_OF_ORDER" },
    });
    await agent.patch(`/v1/admin/rooms/${room.id}`).set("x-csrf-token", csrf).send({ notes: "Leaking tap" });
    expect((await t.ctx.prisma.room.findUniqueOrThrow({ where: { id: room.id } })).status).toBe("OUT_OF_ORDER");
    await agent.patch(`/v1/admin/room-types/${type.id}`).set("x-csrf-token", csrf).send({ bedType: "twin" });
    expect(await t.ctx.prisma.roomType.findUniqueOrThrow({ where: { id: type.id } })).toMatchObject({
      sortOrder: 7,
      isActive: false,
      amenities: ["wifi"],
    });
  });
});
