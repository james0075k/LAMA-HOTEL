import { describe, expect, it, vi } from "vitest";
import { memoryCache } from "./cache";

describe("memoryCache", () => {
  it("calls the source once, then serves from cache", async () => {
    const cache = memoryCache();
    const fn = vi.fn().mockResolvedValue({ rooms: 3 });
    await cache.wrap("rooms:en", 60, ["rooms"], fn);
    await expect(cache.wrap("rooms:en", 60, ["rooms"], fn)).resolves.toEqual({ rooms: 3 });
    expect(fn).toHaveBeenCalledTimes(1);
  });

  it("busting a tag removes every key that carries it", async () => {
    const cache = memoryCache();
    await cache.wrap("rooms:en", 60, ["rooms"], () => Promise.resolve(1));
    await cache.wrap("rooms:ne", 60, ["rooms"], () => Promise.resolve(2));
    await cache.wrap("faqs:en", 60, ["faqs"], () => Promise.resolve(3));
    await cache.bust(["rooms"]);
    expect(cache.size()).toBe(1);
  });

  it("expires entries after their TTL", async () => {
    vi.useFakeTimers();
    const cache = memoryCache();
    const fn = vi.fn().mockResolvedValue("x");
    await cache.wrap("k", 1, [], fn);
    vi.advanceTimersByTime(1500);
    await cache.wrap("k", 1, [], fn);
    expect(fn).toHaveBeenCalledTimes(2);
    vi.useRealTimers();
  });
});

describe("cached values survive serialisation like Redis", () => {
  it("dates come back as Date objects (response schemas use z.date())", async () => {
    const cache = memoryCache();
    const value = {
      publishedAt: new Date("2026-03-15T04:15:00.000Z"),
      title: "2026-03-15T04:15:00.000Z is a title",
      n: 1,
    };
    await cache.wrap("k", 60, [], () => Promise.resolve(value));
    const again = await cache.wrap<typeof value>("k", 60, [], () => Promise.reject(new Error("should be cached")));
    expect(again.publishedAt).toBeInstanceOf(Date);
    expect(again.publishedAt.toISOString()).toBe("2026-03-15T04:15:00.000Z");
    expect(again.n).toBe(1);
  });
});
