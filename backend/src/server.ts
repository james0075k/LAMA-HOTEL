import { createApp } from "./app";
import { buildContext } from "./bootstrap";
import { parseEnv } from "./config/env";
import { startMaintenanceInterval } from "./jobs/maintenance";
import { logger } from "./lib/logger";
import { disconnectPrisma } from "./lib/prisma";
import { disconnectRedis, getRedis } from "./lib/redis";
import { RELEASE_SHA } from "./lib/release";

const env = parseEnv(process.env);
const ctx = buildContext(env);
const redis = env.REDIS_URL ? getRedis(env.REDIS_URL) : undefined;

const app = createApp(ctx, {
  version: RELEASE_SHA,
  checkDb: async () => {
    await ctx.prisma.$queryRaw`SELECT 1`;
  },
  // Without Redis configured (local dev) the API runs in degraded mode by design: readiness says "skipped".
  ...(redis
    ? {
        checkRedis: async () => {
          if (redis.status === "wait" || redis.status === "end") await redis.connect();
          await redis.ping();
        },
      }
    : {}),
});

// Without Redis there is no worker process: expire holds from here (with Redis the worker's BullMQ job does it).
const stopMaintenance = env.REDIS_URL ? undefined : startMaintenanceInterval(ctx);

const server = app.listen(env.PORT, () => {
  logger.info({ port: env.PORT, release: RELEASE_SHA, env: env.NODE_ENV, redis: Boolean(redis) }, "API listening");
});

// PM2 cluster reload sends SIGINT; finish in-flight requests, then close pools (kill_timeout is 8 s).
let shuttingDown = false;
function shutdown(signal: string): void {
  if (shuttingDown) return;
  shuttingDown = true;
  logger.info({ signal }, "Shutting down");
  stopMaintenance?.();
  const force = setTimeout(() => process.exit(1), 7000);
  force.unref();
  server.close(() => {
    disconnectRedis();
    void disconnectPrisma().finally(() => process.exit(0));
  });
}
process.on("SIGINT", () => {
  shutdown("SIGINT");
});
process.on("SIGTERM", () => {
  shutdown("SIGTERM");
});
process.on("unhandledRejection", (reason) => {
  logger.error({ err: reason }, "Unhandled promise rejection");
});
