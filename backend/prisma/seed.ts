// `pnpm db:seed` — idempotent. Owner account from SEED_OWNER_EMAIL / SEED_OWNER_PASSWORD.
import { parseEnv } from "../src/config/env";
import { argon2Hasher } from "../src/lib/password";
import { disconnectPrisma, getPrisma } from "../src/lib/prisma";
import { PLACEHOLDER_NOTE, seed } from "../src/seed/seed";

const env = parseEnv(process.env);
const ownerEmail = process.env.SEED_OWNER_EMAIL;
const ownerPassword = process.env.SEED_OWNER_PASSWORD;
if (!ownerEmail || !ownerPassword) {
  process.stderr.write("Set SEED_OWNER_EMAIL and SEED_OWNER_PASSWORD (12+ characters) first.\n");
  process.exit(1);
}

try {
  const report = await seed(getPrisma(env.DATABASE_URL), argon2Hasher(env.ARGON2_MEMORY_KIB), {
    ownerEmail,
    ownerPassword,
    // Demo experience sessions for local dev / E2E only (refused in production).
    ...(process.env.SEED_DEMO_SLOTS === "true" && env.NODE_ENV !== "production"
      ? { demoSlots: { from: new Date(), days: 60 } }
      : {}),
  });
  process.stdout.write(`Seed done: ${JSON.stringify(report)}\n${PLACEHOLDER_NOTE}\n`);
} finally {
  await disconnectPrisma();
}
