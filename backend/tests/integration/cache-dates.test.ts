import request from "supertest";
import { beforeEach, describe, expect, it } from "vitest";
import { makeTestApp, resetDb } from "../helpers/app";

/* Regression: a cache HIT must serve the same response as a miss (dates used to come back as strings → 500). */

let t: ReturnType<typeof makeTestApp>;
beforeEach(async () => {
  t = makeTestApp();
  await resetDb(t.ctx);
});

describe("cached public responses with dates", () => {
  it("journal list, a post, reviews and the sitemap answer 200 twice in a row", async () => {
    await t.ctx.prisma.post.create({
      data: {
        slug: "tea-season",
        title: { en: "Tea season" },
        excerpt: { en: "e" },
        body: { en: { type: "doc" } },
        authorName: "Yolmo",
        publishedAt: new Date("2026-01-01T00:00:00Z"),
      },
    });
    await t.ctx.prisma.review.create({
      data: {
        author: "A",
        rating: 5,
        body: "Lovely",
        source: "DIRECT",
        published: true,
        stayedAt: new Date("2026-01-10T00:00:00Z"),
      },
    });
    for (const path of ["/v1/posts", "/v1/posts/tea-season", "/v1/reviews", "/v1/sitemap"]) {
      const first = await request(t.app).get(path);
      const second = await request(t.app).get(path);
      expect(first.status, path).toBe(200);
      expect(second.status, `${path} (cached)`).toBe(200);
      expect(second.body).toEqual(first.body);
    }
  });
});
