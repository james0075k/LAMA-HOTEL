// `pnpm openapi` — writes backend/openapi.json and the typed frontend client types.
// CI re-runs it and fails if either file changes (the API and the frontend can't drift apart).
import { execFileSync } from "node:child_process";
import { writeFileSync } from "node:fs";
import { resolve } from "node:path";
import { createApp } from "../src/app";
import { parseEnv } from "../src/config/env";
import { memoryCache } from "../src/lib/cache";
import type { AppContext } from "../src/lib/context";
import { openApiDocument } from "../src/lib/openapi";
import { argon2Hasher } from "../src/lib/password";
import { getPrisma } from "../src/lib/prisma";
import { recordingRevalidator } from "../src/lib/revalidate";
import { memoryMailQueue } from "../src/mail/mail";

// Building the app registers every route; nothing connects to a database here.
const env = parseEnv({
  DATABASE_URL: "postgresql://unused:unused@localhost:1/unused",
  FRONTEND_URL: "http://localhost:3000",
  JWT_ACCESS_SECRET: "x".repeat(32),
  JWT_REFRESH_SECRET: "x".repeat(32),
  TOTP_ENC_KEY: Buffer.alloc(32).toString("base64"),
});
const ctx: AppContext = {
  env,
  prisma: getPrisma(env.DATABASE_URL),
  cache: memoryCache(),
  mail: memoryMailQueue(),
  hasher: argon2Hasher(1024),
  revalidate: recordingRevalidator(),
  now: () => new Date(0),
};
createApp(ctx, { version: "spec", checkDb: () => Promise.resolve(), checkRedis: () => Promise.resolve() });

const specPath = resolve("openapi.json");
writeFileSync(specPath, `${JSON.stringify(openApiDocument(), null, 2)}\n`);

// Relative paths: the Windows shell splits absolute paths containing spaces ("E:\yolmo hotel").
const out = "../frontend/src/lib/api/schema.d.ts";
const bin =
  process.platform === "win32" ? "node_modules\\.bin\\openapi-typescript.cmd" : "node_modules/.bin/openapi-typescript";
execFileSync(bin, ["openapi.json", "-o", out, "--alphabetize"], {
  stdio: "inherit",
  shell: process.platform === "win32",
});
process.stdout.write(`OpenAPI: ${specPath}\nClient types: ${out}\n`);

// Timers created while building the app (rate-limit stores) would keep the process alive.
process.exit(0);
