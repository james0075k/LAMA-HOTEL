import type { Redis } from "ioredis";
import type { PrismaClient } from "../../generated/prisma/client";

/** Real dependency probes used by /v1/readyz. */
export function dependencyChecks(prisma: PrismaClient, redis: Redis) {
  return {
    checkDb: async (): Promise<void> => {
      await prisma.$queryRaw`SELECT 1`;
    },
    checkRedis: async (): Promise<void> => {
      // lazyConnect: the first probe opens the connection; "end" means it was closed and must reopen.
      if (redis.status === "wait" || redis.status === "end") await redis.connect();
      await redis.ping();
    },
  };
}
