import type { Redis } from "ioredis";
import { logger } from "./logger";

/**
 * Read-through cache with tag busting. Public content (rooms, FAQs, posts…) only —
 * NEVER availability or prices (ARCHITECTURE conventions).
 */
export interface Cache {
  wrap<T>(key: string, ttlSeconds: number, tags: string[], fn: () => Promise<T>): Promise<T>;
  bust(tags: string[]): Promise<void>;
}

/** Single-process cache (tests, local dev without Redis). */
export function memoryCache(): Cache & { size(): number } {
  const store = new Map<string, { value: unknown; expires: number }>();
  const tagIndex = new Map<string, Set<string>>();
  return {
    async wrap(key, ttl, tags, fn) {
      const hit = store.get(key);
      if (hit && hit.expires > Date.now()) return hit.value as Awaited<ReturnType<typeof fn>>;
      const value = await fn();
      store.set(key, { value, expires: Date.now() + ttl * 1000 });
      for (const t of tags) {
        const set = tagIndex.get(t) ?? new Set();
        set.add(key);
        tagIndex.set(t, set);
      }
      return value;
    },
    async bust(tags) {
      for (const t of tags) {
        for (const key of tagIndex.get(t) ?? []) store.delete(key);
        tagIndex.delete(t);
      }
      await Promise.resolve();
    },
    size: () => store.size,
  };
}

/**
 * Redis cache. Values are JSON; each tag is a Redis set of keys. Any Redis failure falls back to calling `fn`
 * (the site must keep working when Redis is down — CICD_TESTING §3).
 */
export function redisCache(redis: Redis, prefix: string): Cache {
  const k = (key: string) => `${prefix}:cache:${key}`;
  const tagKey = (tag: string) => `${prefix}:tag:${tag}`;
  return {
    async wrap(key, ttl, tags, fn) {
      try {
        const raw = await redis.get(k(key));
        if (raw !== null) return JSON.parse(raw) as Awaited<ReturnType<typeof fn>>;
      } catch (err) {
        logger.warn({ err }, "cache read failed; serving from source");
        return fn();
      }
      const value = await fn();
      try {
        const multi = redis.multi().set(k(key), JSON.stringify(value), "EX", ttl);
        for (const t of tags) multi.sadd(tagKey(t), k(key)).expire(tagKey(t), ttl * 2);
        await multi.exec();
      } catch (err) {
        logger.warn({ err }, "cache write failed");
      }
      return value;
    },
    async bust(tags) {
      try {
        for (const t of tags) {
          const keys = await redis.smembers(tagKey(t));
          if (keys.length) await redis.del(...keys);
          await redis.del(tagKey(t));
        }
      } catch (err) {
        logger.warn({ err, tags }, "cache bust failed");
      }
    },
  };
}
