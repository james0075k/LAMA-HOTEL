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
