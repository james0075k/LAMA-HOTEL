// Shared ISR / data cache for Next.js on the Hostinger VPS (PM2 runs 2 instances; both must see the same cache
// so revalidateTag after an admin edit refreshes every instance). Used only by staging/production builds
// (see next.config.ts). Falls back to in-memory LRU when REDIS_URL is missing or Redis is down — the site keeps working.
import { CacheHandler } from "@fortedigital/nextjs-cache-handler";
import createLruHandler from "@fortedigital/nextjs-cache-handler/local-lru";
import createRedisHandler from "@fortedigital/nextjs-cache-handler/redis-strings";
import { PHASE_PRODUCTION_BUILD } from "next/constants.js";
import { createClient } from "redis";

/** @type {Promise<import("@fortedigital/nextjs-cache-handler").CacheHandlerConfig> | undefined} */
let configPromise;

async function buildConfig() {
  const lru = createLruHandler();
  const redisUrl = process.env.REDIS_URL;

  // Never touch Redis during `next build` in CI.
  if (!redisUrl || process.env.NEXT_PHASE === PHASE_PRODUCTION_BUILD) {
    return { handlers: [lru] };
  }

  const appEnv = process.env.NEXT_PUBLIC_ENV ?? "local";
  const client = createClient({
    url: redisUrl,
    // Fail commands immediately while disconnected instead of queueing them (a queued GET would stall a page).
    disableOfflineQueue: true,
    socket: { connectTimeout: 2000, reconnectStrategy: (n) => Math.min(n * 200, 5000) },
  });
  let lastWarn = 0;
  client.on("error", (err) => {
    if (Date.now() - lastWarn < 60_000) return; // one line per minute, not one per reconnect attempt
    lastWarn = Date.now();
    console.warn("[cache-handler] Redis error:", err instanceof Error ? err.message : err);
  });

  // connect() keeps retrying forever with a reconnectStrategy, so bound the first attempt ourselves.
  let timer;
  try {
    await Promise.race([
      client.connect(),
      new Promise((_, reject) => {
        timer = setTimeout(() => reject(new Error("connect timed out after 3 s")), 3000);
      }),
    ]);
  } catch (err) {
    console.warn("[cache-handler] Redis unavailable, using in-memory cache:", err instanceof Error ? err.message : err);
    client.destroy();
    return { handlers: [lru] };
  } finally {
    clearTimeout(timer);
  }

  const redis = createRedisHandler({
    client,
    keyPrefix: `yolmo:${appEnv}:next:`,
    timeoutMs: 1000,
  });
  return { handlers: [redis, lru] };
}

CacheHandler.onCreation(() => {
  configPromise ??= buildConfig();
  return configPromise;
});

export default CacheHandler;
