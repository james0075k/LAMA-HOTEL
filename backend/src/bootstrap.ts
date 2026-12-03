import { RedisStore, type RedisReply } from "rate-limit-redis";
import type { Env } from "./config/env";
import { memoryCache, redisCache } from "./lib/cache";
import type { AppContext } from "./lib/context";
import { argon2Hasher } from "./lib/password";
import { getPrisma } from "./lib/prisma";
import { getRedis } from "./lib/redis";
import { httpRevalidator } from "./lib/revalidate";
import { bullMailQueue, directMailQueue, logMailer, smtpMailer } from "./mail/mail";

/** Production wiring. With REDIS_URL: Redis cache, Redis rate limits, BullMQ mail. Without: memory + inline mail. */
export function buildContext(env: Env): AppContext {
  const prisma = getPrisma(env.DATABASE_URL);
  const prefix = `yolmo:${env.COOKIE_PREFIX}`;
  const mailer = env.SMTP_URL ? smtpMailer(env.SMTP_URL, env.MAIL_FROM) : logMailer;

  if (!env.REDIS_URL) {
    return {
      env,
      prisma,
      cache: memoryCache(),
      mail: directMailQueue(mailer),
      hasher: argon2Hasher(env.ARGON2_MEMORY_KIB),
      revalidate: httpRevalidator(env.REVALIDATE_TARGETS, env.REVALIDATE_SECRET),
      now: () => new Date(),
    };
  }

  const redis = getRedis(env.REDIS_URL);
  const redisUrl = new URL(env.REDIS_URL);
  return {
    env,
    prisma,
    cache: redisCache(redis, prefix),
    mail: bullMailQueue(redisUrl.toString(), prefix, directMailQueue(mailer)),
    hasher: argon2Hasher(env.ARGON2_MEMORY_KIB),
    revalidate: httpRevalidator(env.REVALIDATE_TARGETS, env.REVALIDATE_SECRET),
    rateLimitStore: (p) =>
      new RedisStore({
        prefix: `${prefix}:${p}`,
        sendCommand: (command: string, ...args: string[]) => redis.call(command, ...args) as Promise<RedisReply>,
      }),
    now: () => new Date(),
  };
}
