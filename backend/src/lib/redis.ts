import { Redis } from "ioredis";
import { logger } from "./logger";

let client: Redis | undefined;

export function getRedis(url: string): Redis {
  if (!client) {
    client = new Redis(url, {
      lazyConnect: true,
      maxRetriesPerRequest: 2,
      enableOfflineQueue: false, // fail fast: the app must degrade, not hang, when Redis is down
      connectTimeout: 2000,
    });
    // Without a listener ioredis prints "Unhandled error event" on every reconnect attempt.
    client.on("error", (err: Error) => {
      logger.warn({ err: err.message }, "Redis connection error");
    });
  }
  return client;
}

export function disconnectRedis(): void {
  client?.disconnect();
  client = undefined;
}
