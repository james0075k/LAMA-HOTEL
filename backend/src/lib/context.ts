import type { Store } from "express-rate-limit";
import type { Env } from "../config/env";
import type { PrismaClient } from "../generated/prisma/client";
import type { MailQueue } from "../mail/mail";
import type { Cache } from "./cache";
import type { PasswordHasher } from "./password";
import type { Revalidator } from "./revalidate";

/** Everything a module needs, injected once (tests swap in memory implementations). */
export interface AppContext {
  env: Env;
  prisma: PrismaClient;
  cache: Cache;
  mail: MailQueue;
  hasher: PasswordHasher;
  revalidate: Revalidator;
  /** Rate-limit store factory: Redis in production, memory when undefined. */
  rateLimitStore?: (prefix: string) => Store;
  now: () => Date;
}

/** Prisma client or an interactive-transaction client — repos accept either. */
export type Db = Parameters<Parameters<PrismaClient["$transaction"]>[0]>[0] | PrismaClient;
