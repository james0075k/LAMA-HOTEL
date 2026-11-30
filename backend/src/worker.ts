// Background worker (PM2 "worker"). BullMQ queues — expire holds, emails, reports — are added in Phase 3/5.
// For now it validates env, proves Redis is reachable and stays alive so the PM2 process list is complete.
import { parseEnv } from "./config/env";
import { logger } from "./lib/logger";
import { disconnectRedis, getRedis } from "./lib/redis";
import { RELEASE_SHA } from "./lib/release";

const env = parseEnv(process.env);
const redis = getRedis(env.REDIS_URL);

async function main(): Promise<void> {
  try {
    await redis.connect();
    await redis.ping();
    logger.info({ release: RELEASE_SHA }, "Worker ready (no queues registered yet)");
  } catch (err) {
    logger.error({ err }, "Worker could not reach Redis; will keep retrying");
  }
}

const keepAlive = setInterval(() => undefined, 60_000);

function shutdown(): void {
  clearInterval(keepAlive);
  disconnectRedis();
  process.exit(0);
}
process.on("SIGINT", shutdown);
process.on("SIGTERM", shutdown);

void main();
