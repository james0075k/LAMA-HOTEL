import { createApp } from "./app";
import { parseEnv } from "./config/env";
import { logger } from "./lib/logger";
import { disconnectPrisma, getPrisma } from "./lib/prisma";
import { disconnectRedis, getRedis } from "./lib/redis";
import { RELEASE_SHA } from "./lib/release";
import { dependencyChecks } from "./modules/health/checks";

const env = parseEnv(process.env);
const prisma = getPrisma(env.DATABASE_URL);
const redis = getRedis(env.REDIS_URL);

const app = createApp({
  corsOrigins: env.CORS_ORIGINS,
  rateLimitPerMin: env.RATE_LIMIT_PER_MIN,
  health: {
    version: RELEASE_SHA,
    ...dependencyChecks(prisma, redis),
  },
});

const server = app.listen(env.PORT, () => {
  logger.info({ port: env.PORT, release: RELEASE_SHA, env: env.NODE_ENV }, "API listening");
});

// PM2 cluster reload sends SIGINT; finish in-flight requests, then close pools (kill_timeout is 8 s).
let shuttingDown = false;
function shutdown(signal: string): void {
  if (shuttingDown) return;
  shuttingDown = true;
  logger.info({ signal }, "Shutting down");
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
