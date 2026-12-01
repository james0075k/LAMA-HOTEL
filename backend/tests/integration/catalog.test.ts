import request from "supertest";
import { beforeEach, describe, expect, it } from "vitest";
import { asRole, body, err, json, makeTestApp, nextCursor, resetDb, rows } from "../helpers/app";

let t: ReturnType<typeof makeTestApp>;
beforeEach(async () => {
  t = makeTestApp({ CLOUDINARY_URL: "cloudinary://key123:secret456@yolmo-cloud" });
  await resetDb(t.ctx);
});

const L = (en: string, ne?: string) => (ne ? { en, ne } : { en });

const roomType = {
  slug: "garden-room",
  name: L("Garden room", "बगैंचा कोठा"),
  summary: L("Windows over the tea rows."),
  description: L("A quiet room with a view of the terraces."),
  sizeM2: 32,
  maxAdults: 2,
  maxChildren: 1,
  bedType: "King",
  view: "Tea garden",
  amenities: ["wifi", "gardenView"],
  baseRatePaisa: 1_250_000,
};

async function addMedia(agent: request.Agent, csrf: string, n: number) {
  const res = await agent
    .post("/v1/admin/media")
    .set("x-csrf-token", csrf)
    .send({
      publicId: `yolmo/photo-${String(n)}`,
      url: `https://res.cloudinary.com/yolmo-cloud/image/upload/yolmo/photo-${String(n)}.webp`,
      alt: L(`Photo ${String(n)}`, `फोटो ${String(n)}`),
      width: 1600,
      height: 1067,
      bytes: 240_000,
      format: "webp",
    });
  expect(res.status).toBe(201);
  return body(res).id ?? "";
}

describe("rooms", () => {
  it("manager creates a room type with photos; the public sees it localised and cached", async () => {
    const { agent, csrf } = await asRole(t.ctx, t.app, "MANAGER");
    const created = await agent.post("/v1/admin/room-types").set("x-csrf-token", csrf).send(roomType);
    expect(created.status).toBe(201);
    const m1 = await addMedia(agent, csrf, 1);
    const m2 = await addMedia(agent, csrf, 2);
    const withImages = await agent
      .put(`/v1/admin/room-types/${String(body(created).id)}/images`)
      .set("x-csrf-token", csrf)
      .send({ mediaIds: [m2, m1] });
    expect((json(withImages) as { images: { mediaId: string }[] }).images.map((i) => i.mediaId)).toEqual([m2, m1]);

    const en = await request(t.app).get("/v1/rooms");
    expect(rows(en)).toHaveLength(1);
    expect(rows(en)[0]).toMatchObject({ slug: "garden-room", name: "Garden room", fromPaisa: 1_250_000 });
    expect((json(en) as { data: { images: { alt: string }[] }[] }).data[0]?.images[0]?.alt).toBe("Photo 2");

    const ne = await request(t.app).get("/v1/rooms/garden-room?locale=ne");
    expect(body(ne).name).toBe("बगैंचा कोठा");
    expect(body(ne).summary).toBe("Windows over the tea rows."); // falls back to English
    expect((json(ne) as { images: { alt: string }[] }).images[0]?.alt).toBe("फोटो 2");

    // Admin edit busts the cache and revalidates the frontend
    await agent
      .patch(`/v1/admin/room-types/${String(body(created).id)}`)
      .set("x-csrf-token", csrf)
      .send({ baseRatePaisa: 1_400_000 });
    expect((json(await request(t.app).get("/v1/rooms")) as { data: { fromPaisa: number }[] }).data[0]?.fromPaisa).toBe(
      1_400_000,
    );
    expect(t.revalidate.calls).toContainEqual(["rooms"]);
  });

  it("hidden room types disappear from the public site; unknown slugs 404", async () => {
    const { agent, csrf } = await asRole(t.ctx, t.app, "OWNER");
    const c = await agent
      .post("/v1/admin/room-types")
      .set("x-csrf-token", csrf)
      .send({ ...roomType, isActive: false });
    expect(c.status).toBe(201);
    expect(rows(await request(t.app).get("/v1/rooms"))).toEqual([]);
    expect((await request(t.app).get("/v1/rooms/garden-room")).status).toBe(404);
    expect((await request(t.app).get("/v1/rooms/Not_A_Slug")).status).toBe(400);
  });

  it("slugs are unique; validation explains bad input", async () => {
    const { agent, csrf } = await asRole(t.ctx, t.app, "MANAGER");
    await agent.post("/v1/admin/room-types").set("x-csrf-token", csrf).send(roomType);
    expect((await agent.post("/v1/admin/room-types").set("x-csrf-token", csrf).send(roomType)).status).toBe(409);
    const bad = await agent
      .post("/v1/admin/room-types")
      .set("x-csrf-token", csrf)
      .send({ ...roomType, slug: "x", baseRatePaisa: 12.5 });
    expect(bad.status).toBe(400);
    expect(err(bad).details.map((d: { path: string }) => d.path)).toEqual(
      expect.arrayContaining(["slug", "baseRatePaisa"]),
    );
  });

  it("rooms: add, renumber clash 409, can't delete a type that still has rooms", async () => {
    const { agent, csrf } = await asRole(t.ctx, t.app, "MANAGER");
    const type = (await agent.post("/v1/admin/room-types").set("x-csrf-token", csrf).send(roomType)).body as {
      id: string;
    };
    const r101 = await agent
      .post("/v1/admin/rooms")
      .set("x-csrf-token", csrf)
      .send({ number: "101", roomTypeId: type.id });
    expect(r101.status).toBe(201);
    await agent.post("/v1/admin/rooms").set("x-csrf-token", csrf).send({ number: "102", roomTypeId: type.id });
    expect(
      (
        await agent
          .patch(`/v1/admin/rooms/${String(body(r101).id)}`)
          .set("x-csrf-token", csrf)
          .send({ number: "102" })
      ).status,
    ).toBe(409);
    const outOfOrder = await agent
      .patch(`/v1/admin/rooms/${body(r101).id ?? ""}`)
      .set("x-csrf-token", csrf)
      .send({ status: "OUT_OF_ORDER" });
    expect(body(outOfOrder).status).toBe("OUT_OF_ORDER");
    expect(
      (await agent.post("/v1/admin/rooms").set("x-csrf-token", csrf).send({ number: "9", roomTypeId: "missing" }))
        .status,
    ).toBe(404);
    expect((await agent.delete(`/v1/admin/room-types/${type.id}`).set("x-csrf-token", csrf)).status).toBe(409);
    const list = await agent.get("/v1/admin/room-types");
    expect((json(list) as { data: { rooms: { number: string }[] }[] }).data[0]?.rooms.map((r) => r.number)).toEqual([
      "101",
      "102",
    ]);
  });

  it("deletes an empty room type and 404s afterwards", async () => {
    const { agent, csrf } = await asRole(t.ctx, t.app, "OWNER");
    const type = (await agent.post("/v1/admin/room-types").set("x-csrf-token", csrf).send(roomType)).body as {
      id: string;
    };
    expect((await agent.delete(`/v1/admin/room-types/${type.id}`).set("x-csrf-token", csrf)).status).toBe(204);
    expect((await agent.get(`/v1/admin/room-types/${type.id}`)).status).toBe(404);
  });

  it("setting photos that don't exist is a 404", async () => {
    const { agent, csrf } = await asRole(t.ctx, t.app, "MANAGER");
    const type = (await agent.post("/v1/admin/room-types").set("x-csrf-token", csrf).send(roomType)).body as {
      id: string;
    };
    const res = await agent
      .put(`/v1/admin/room-types/${type.id}/images`)
      .set("x-csrf-token", csrf)
      .send({ mediaIds: ["nope"] });
    expect(res.status).toBe(404);
    expect(
      (
        await agent
          .put(`/v1/admin/room-types/${type.id}/images`)
          .set("x-csrf-token", csrf)
          .send({ mediaIds: ["a", "a"] })
      ).status,
    ).toBe(400);
  });
});

describe("experiences", () => {
  const exp = {
    slug: "tea-tasting",
    name: L("Tea tasting", "चिया स्वाद"),
    summary: L("First and second flush side by side."),
    body: L("Our tea host pours four Ilam teas."),
    durationMin: 60,
    pricePaisa: 250_000,
    maxGuests: 8,
    category: "TEA",
    isHotelRun: true,
  };

  it("content editor manages experiences; public filters by category", async () => {
    const { agent, csrf } = await asRole(t.ctx, t.app, "CONTENT_EDITOR");
    const a = await agent.post("/v1/admin/experiences").set("x-csrf-token", csrf).send(exp);
    expect(a.status).toBe(201);
    await agent
      .post("/v1/admin/experiences")
      .set("x-csrf-token", csrf)
      .send({ ...exp, slug: "cheese-tasting", category: "CHEESE", isHotelRun: false });
    expect(rows(await request(t.app).get("/v1/experiences"))).toHaveLength(2);
    const tea = await request(t.app).get("/v1/experiences?category=TEA&locale=ne");
    expect((json(tea) as { data: { name: string }[] }).data.map((e) => e.name)).toEqual(["चिया स्वाद"]);
    expect(body(await request(t.app).get("/v1/experiences/cheese-tasting")).isHotelRun).toBe(false);
    expect((await request(t.app).get("/v1/experiences?category=SPA")).status).toBe(400);

    const m = await addMedia(agent, csrf, 9);
    const imgs = await agent
      .put(`/v1/admin/experiences/${String(body(a).id)}/images`)
      .set("x-csrf-token", csrf)
      .send({ mediaIds: [m] });
    expect(body(imgs).images).toHaveLength(1);
    expect(
      (
        await agent
          .patch(`/v1/admin/experiences/${String(body(a).id)}`)
          .set("x-csrf-token", csrf)
          .send({ isActive: false })
      ).status,
    ).toBe(200);
    expect((await request(t.app).get("/v1/experiences/tea-tasting")).status).toBe(404);
    expect(body(await agent.get(`/v1/admin/experiences/${String(body(a).id)}`)).isActive).toBe(false);
  });

  it("can't delete an experience with booked slots; can delete otherwise", async () => {
    const { agent, csrf } = await asRole(t.ctx, t.app, "MANAGER");
    const a = (await agent.post("/v1/admin/experiences").set("x-csrf-token", csrf).send(exp)).body as { id: string };
    await t.ctx.prisma.experienceSlot.create({
      data: { experienceId: a.id, startsAt: new Date(), capacity: 8, booked: 2 },
    });
    expect((await agent.delete(`/v1/admin/experiences/${a.id}`).set("x-csrf-token", csrf)).status).toBe(409);
    await t.ctx.prisma.experienceSlot.deleteMany({});
    expect((await agent.delete(`/v1/admin/experiences/${a.id}`).set("x-csrf-token", csrf)).status).toBe(204);
    expect((await agent.post("/v1/admin/experiences").set("x-csrf-token", csrf).send(exp)).status).toBe(201);
    expect((await agent.post("/v1/admin/experiences").set("x-csrf-token", csrf).send(exp)).status).toBe(409);
  });
});

describe("media", () => {
  it("issues a Cloudinary signature for the yolmo folder", async () => {
    const { agent, csrf } = await asRole(t.ctx, t.app, "CONTENT_EDITOR");
    const res = await agent.post("/v1/admin/media/sign").set("x-csrf-token", csrf);
    expect(res.status).toBe(200);
    expect(res.body).toMatchObject({
      apiKey: "key123",
      folder: "yolmo",
      uploadUrl: "https://api.cloudinary.com/v1_1/yolmo-cloud/image/upload",
    });
    expect(body(res).signature).toMatch(/^[a-f0-9]{40}$/);
    expect(JSON.stringify(res.body)).not.toContain("secret456");
  });

  it("503s with a clear message when Cloudinary isn't configured", async () => {
    const bare = makeTestApp();
    const { agent, csrf } = await asRole(bare.ctx, bare.app, "OWNER");
    const res = await agent.post("/v1/admin/media/sign").set("x-csrf-token", csrf);
    expect(res.status).toBe(503);
    expect(err(res).message).toContain("CLOUDINARY_URL");
  });

  it("only accepts Cloudinary URLs in our folder, sane sizes and formats", async () => {
    const { agent, csrf } = await asRole(t.ctx, t.app, "OWNER");
    const bad = await agent
      .post("/v1/admin/media")
      .set("x-csrf-token", csrf)
      .send({
        publicId: "other/x",
        url: "https://evil.example.com/x.svg",
        alt: L("x"),
        width: 10,
        height: 10,
        bytes: 99_999_999,
        format: "svg",
      });
    expect(bad.status).toBe(400);
    expect(err(bad).details.map((d: { path: string }) => d.path)).toEqual(
      expect.arrayContaining(["publicId", "url", "bytes", "format"]),
    );
  });

  it("lists, edits alt text, refuses to delete photos in use", async () => {
    const { agent, csrf } = await asRole(t.ctx, t.app, "MANAGER");
    const m = await addMedia(agent, csrf, 3);
    expect(
      (
        await agent
          .post("/v1/admin/media")
          .set("x-csrf-token", csrf)
          .send({
            publicId: "yolmo/photo-3",
            url: "https://res.cloudinary.com/yolmo-cloud/image/upload/yolmo/photo-3.webp",
            alt: L("dup"),
            width: 1,
            height: 1,
            bytes: 1,
            format: "jpg",
          })
      ).status,
    ).toBe(409);
    const type = (await agent.post("/v1/admin/room-types").set("x-csrf-token", csrf).send(roomType)).body as {
      id: string;
    };
    await agent
      .put(`/v1/admin/room-types/${type.id}/images`)
      .set("x-csrf-token", csrf)
      .send({ mediaIds: [m] });
    const list = await agent.get("/v1/admin/media");
    expect(rows(list)[0]).toMatchObject({ id: m, usedBy: 1 });
    expect((await agent.delete(`/v1/admin/media/${m}`).set("x-csrf-token", csrf)).status).toBe(409);
    const alt = await agent
      .patch(`/v1/admin/media/${m}`)
      .set("x-csrf-token", csrf)
      .send({ alt: L("Morning mist on the terraces") });
    expect((json(alt) as { alt: { en: string } }).alt.en).toBe("Morning mist on the terraces");
    await agent.put(`/v1/admin/room-types/${type.id}/images`).set("x-csrf-token", csrf).send({ mediaIds: [] });
    expect((await agent.delete(`/v1/admin/media/${m}`).set("x-csrf-token", csrf)).status).toBe(204);
    expect(
      (
        await agent
          .patch(`/v1/admin/media/${m}`)
          .set("x-csrf-token", csrf)
          .send({ alt: L("x") })
      ).status,
    ).toBe(404);
  });
});

describe("faqs, content, posts, reviews", () => {
  it("FAQs: create, publish/unpublish, delete; public sees published only, by category", async () => {
    const { agent, csrf } = await asRole(t.ctx, t.app, "CONTENT_EDITOR");
    const q = await agent
      .post("/v1/admin/faqs")
      .set("x-csrf-token", csrf)
      .send({
        question: L("What makes Yolmo Hotel unique?"),
        answer: L("The tea gardens are the view."),
        category: "stay",
      });
    expect(q.status).toBe(201);
    await agent
      .post("/v1/admin/faqs")
      .set("x-csrf-token", csrf)
      .send({ question: L("Draft?"), answer: L("No"), category: "stay", published: false });
    expect(rows(await request(t.app).get("/v1/faqs?category=stay"))).toHaveLength(1);
    await agent
      .patch(`/v1/admin/faqs/${String(body(q).id)}`)
      .set("x-csrf-token", csrf)
      .send({ published: false });
    expect(rows(await request(t.app).get("/v1/faqs"))).toHaveLength(0);
    expect(rows(await agent.get("/v1/admin/faqs"))).toHaveLength(2);
    expect((await agent.delete(`/v1/admin/faqs/${String(body(q).id)}`).set("x-csrf-token", csrf)).status).toBe(204);
    expect((await agent.delete(`/v1/admin/faqs/${String(body(q).id)}`).set("x-csrf-token", csrf)).status).toBe(404);
    expect(
      (
        await agent
          .post("/v1/admin/faqs")
          .set("x-csrf-token", csrf)
          .send({ question: L("x"), answer: L("y"), category: "Bad Cat" })
      ).status,
    ).toBe(400);
  });

  it("content blocks: put, read per locale, delete", async () => {
    const { agent, csrf } = await asRole(t.ctx, t.app, "CONTENT_EDITOR");
    const put = await agent
      .put("/v1/admin/content/home/hero.title")
      .set("x-csrf-token", csrf)
      .send({ value: { en: "Wake up above the tea gardens of Ilam.", ne: "इलामका चिया बगानमाथि ब्युँझनुहोस्।" } });
    expect(put.status).toBe(200);
    expect((json(put) as { blocks: object[] }).blocks[0]).toMatchObject({
      key: "hero.title",
      updatedBy: "CONTENT_EDITOR Person",
    });
    await agent
      .put("/v1/admin/content/home/hero.list")
      .set("x-csrf-token", csrf)
      .send({ value: { en: ["a", "b"] } });
    const ne = await request(t.app).get("/v1/content/home?locale=ne");
    expect(body(ne).blocks).toEqual({ "hero.title": "इलामका चिया बगानमाथि ब्युँझनुहोस्।", "hero.list": ["a", "b"] });
    expect(t.revalidate.calls).toContainEqual(["content:home"]);
    expect((await agent.delete("/v1/admin/content/home/hero.list").set("x-csrf-token", csrf)).status).toBe(204);
    expect(Object.keys((json(await agent.get("/v1/admin/content/home")) as { blocks: object[] }).blocks)).toHaveLength(
      1,
    );
    expect((await request(t.app).get("/v1/content/Home!")).status).toBe(400);
  });

  it("posts: drafts and scheduled stories stay hidden; cursor pagination", async () => {
    const { agent, csrf } = await asRole(t.ctx, t.app, "CONTENT_EDITOR");
    const doc = { en: { type: "doc", content: [] } };
    const base = { title: L("Story"), excerpt: L("Excerpt"), body: doc, authorName: "Yolmo team" };
    const past = Date.now() - 86_400_000;
    for (let i = 0; i < 3; i++) {
      const r = await agent
        .post("/v1/admin/posts")
        .set("x-csrf-token", csrf)
        .send({ ...base, slug: `story-${String(i)}`, publishedAt: new Date(past + i * 1000).toISOString() });
      expect(r.status).toBe(201);
    }
    await agent
      .post("/v1/admin/posts")
      .set("x-csrf-token", csrf)
      .send({ ...base, slug: "draft" });
    await agent
      .post("/v1/admin/posts")
      .set("x-csrf-token", csrf)
      .send({ ...base, slug: "future", publishedAt: new Date(Date.now() + 86_400_000).toISOString() });

    const page1 = await request(t.app).get("/v1/posts?limit=2");
    expect((json(page1) as { data: { slug: string }[] }).data.map((p) => p.slug)).toEqual(["story-2", "story-1"]);
    expect(nextCursor(page1)).toEqual(expect.any(String));
    const page2 = await request(t.app).get(`/v1/posts?limit=2&cursor=${String(nextCursor(page1))}`);
    expect((json(page2) as { data: { slug: string }[] }).data.map((p) => p.slug)).toEqual(["story-0"]);
    expect(nextCursor(page2)).toBeNull();
    expect((await request(t.app).get("/v1/posts/draft")).status).toBe(404);
    expect(body(await request(t.app).get("/v1/posts/story-1")).body).toEqual({ type: "doc", content: [] });

    const admin = await agent.get("/v1/admin/posts?limit=50");
    expect(rows(admin)).toHaveLength(5);
    const draftId = rows(admin).find((p) => p.slug === "draft")?.id ?? "";
    await agent
      .patch(`/v1/admin/posts/${draftId}`)
      .set("x-csrf-token", csrf)
      .send({ publishedAt: new Date(past).toISOString() });
    expect((await request(t.app).get("/v1/posts/draft")).status).toBe(200);
    expect(
      (
        await agent
          .post("/v1/admin/posts")
          .set("x-csrf-token", csrf)
          .send({ ...base, slug: "draft" })
      ).status,
    ).toBe(409);
    expect((await agent.delete(`/v1/admin/posts/${draftId}`).set("x-csrf-token", csrf)).status).toBe(204);
  });

  it("reviews: only published ones are public; summary averages", async () => {
    const { agent, csrf } = await asRole(t.ctx, t.app, "CONTENT_EDITOR");
    const r = {
      author: "Guest",
      rating: 5,
      body: "A real review from a real stay.",
      source: "GOOGLE",
      published: true,
      stayedAt: "2026-10-02",
    };
    const a = await agent.post("/v1/admin/reviews").set("x-csrf-token", csrf).send(r);
    expect(a.status).toBe(201);
    await agent
      .post("/v1/admin/reviews")
      .set("x-csrf-token", csrf)
      .send({ ...r, rating: 4 });
    await agent
      .post("/v1/admin/reviews")
      .set("x-csrf-token", csrf)
      .send({ ...r, rating: 1, published: false });
    expect(rows(await request(t.app).get("/v1/reviews"))).toHaveLength(2);
    expect((await request(t.app).get("/v1/reviews/summary")).body).toEqual({ count: 2, average: 4.5 });
    expect(rows(await agent.get("/v1/admin/reviews?published=false"))).toHaveLength(1);
    await agent
      .patch(`/v1/admin/reviews/${String(body(a).id)}`)
      .set("x-csrf-token", csrf)
      .send({ published: false, stayedAt: null });
    expect(body(await request(t.app).get("/v1/reviews/summary")).count).toBe(1);
    expect(
      (
        await agent
          .post("/v1/admin/reviews")
          .set("x-csrf-token", csrf)
          .send({ ...r, rating: 6 })
      ).status,
    ).toBe(400);
    expect((await agent.delete(`/v1/admin/reviews/${String(body(a).id)}`).set("x-csrf-token", csrf)).status).toBe(204);
    expect(
      (
        await agent
          .patch(`/v1/admin/reviews/${String(body(a).id)}`)
          .set("x-csrf-token", csrf)
          .send({ rating: 3 })
      ).status,
    ).toBe(404);
  });
});
