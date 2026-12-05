// Local copy of the CI e2e backend (.github/workflows/ci.yml → job "e2e") — no Docker needed.
// `pnpm e2e:stack` → throwaway PostgreSQL 16 (random port, temp dir) → migrate → seed → build → mock gateway (:4010)
// → API (:4000), all with the same env values as CI. Ctrl+C stops everything and deletes the database.
// Then, in another terminal: `cd frontend; pnpm e2e:local` (builds the site against this API and runs Playwright).
import { execFileSync, spawn } from "node:child_process";
import { createServer } from "node:net";
import { mkdtempSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import EmbeddedPostgres from "embedded-postgres";

// Fail fast with a clear message if a previous run (killed without Ctrl+C) still holds a port.
const isFree = (port) =>
  new Promise((resolve) => {
    const srv = createServer().once("error", () => {
      resolve(false);
    });
    srv.listen(port, "127.0.0.1", () => {
      srv.close(() => {
        resolve(true);
      });
    });
  });
for (const [port, what] of [
  [4000, "API"],
  [4010, "mock gateway"],
]) {
  if (!(await isFree(port))) {
    process.stderr.write(`Port ${String(port)} (${what}) is in use — stop the old process first.
`);
    process.exit(1);
  }
}
// Random Postgres port: a leftover database from an interrupted run can never collide.
const PORT = 55_000 + Math.floor(Math.random() * 900);
// Mirrors the CI job env. Test-only values: none of these are real secrets.
const env = {
  ...process.env,
  NODE_ENV: "development",
  LOG_LEVEL: "warn",
  DATABASE_URL: `postgresql://yolmo:yolmo@localhost:${String(PORT)}/yolmo_e2e`,
  REDIS_URL: "",
  FRONTEND_URL: "http://127.0.0.1:3000",
  CORS_ORIGINS: "http://127.0.0.1:3000",
  JWT_ACCESS_SECRET: "e2e-access-secret-at-least-32-characters-long",
  JWT_REFRESH_SECRET: "e2e-refresh-secret-at-least-32-characters-long",
  TOTP_ENC_KEY: "Y2ktb25seS10b3RwLWtleS0zMi1ieXRlcy1sb25nISE=",
  FORM_RATE_LIMIT_PER_HOUR: "10000",
  RATE_LIMIT_PER_MIN: "10000",
  PAYMENTS_MODE: "sandbox",
  KHALTI_SECRET_KEY: "e2e_test_key",
  KHALTI_BASE_URL: "http://127.0.0.1:4010/khalti",
  ESEWA_PRODUCT_CODE: "EPAYTEST",
  ESEWA_SECRET_KEY: "8gBm/:&EnhH.1/q", // eSewa's published sandbox secret
  ESEWA_FORM_URL: "http://127.0.0.1:4010/esewa/form",
  ESEWA_STATUS_URL: "http://127.0.0.1:4010/esewa/status",
  CARD_GATEWAY: "mock",
  MOCK_GATEWAY_URL: "http://127.0.0.1:4010",
  SEED_OWNER_EMAIL: "owner@e2e.test",
  SEED_OWNER_PASSWORD: "e2e-owner-passphrase-123",
  SEED_DEMO_SLOTS: "true",
};

const win = process.platform === "win32";
const run = (cmd, args) => {
  process.stdout.write(`› ${cmd} ${args.join(" ")}\n`);
  execFileSync(cmd, args, { env, stdio: "inherit", shell: win });
};

const dir = mkdtempSync(join(tmpdir(), "yolmo-e2e-pg-"));
const pg = new EmbeddedPostgres({
  databaseDir: dir,
  user: "yolmo",
  password: "yolmo",
  port: PORT,
  persistent: false,
  onLog: () => undefined,
  initdbFlags: ["--encoding=UTF8", "--locale=C"],
});
await pg.initialise();
await pg.start();
await pg.createDatabase("yolmo_e2e");

const children = [];
// On Windows `kill()` only ends the cmd.exe wrapper around pnpm, leaving tsx/node holding the port —
// end the whole tree instead.
const killTree = (c) => {
  if (c.exitCode !== null || c.pid === undefined) return;
  if (win) {
    try {
      execFileSync("taskkill", ["/PID", String(c.pid), "/T", "/F"], { stdio: "ignore" });
    } catch {
      /* already gone */
    }
  } else c.kill();
};
const stop = async (code = 0) => {
  for (const c of children) killTree(c);
  await pg.stop();
  rmSync(dir, { recursive: true, force: true });
  process.exit(code);
};
process.on("SIGINT", () => void stop());
process.on("SIGTERM", () => void stop());

try {
  run("pnpm", ["prisma", "migrate", "deploy"]);
  run("pnpm", ["db:seed"]);
  run("pnpm", ["build"]);
} catch (e) {
  process.stderr.write(`setup failed: ${String(e)}\n`);
  await stop(1);
}

// `shell` only for pnpm (a .cmd on Windows); node runs directly (its path may contain spaces).
const start = (name, cmd, args, shell = false) => {
  const c = spawn(cmd, args, { env, stdio: ["ignore", "inherit", "inherit"], shell });
  c.on("exit", (code) => {
    process.stderr.write(`${name} exited (${String(code)})\n`);
  });
  children.push(c);
};
start("mock gateway", "pnpm", ["mock:gateway"], win);
start("api", process.execPath, ["dist/server.js"]);

let ready = false;
for (let i = 0; i < 60 && !ready; i++) {
  try {
    const [api, gw] = await Promise.all([
      fetch("http://127.0.0.1:4000/v1/readyz"),
      fetch("http://127.0.0.1:4010/").catch(() => undefined),
    ]);
    ready = api.ok && gw !== undefined;
  } catch {
    /* not up yet */
  }
  if (!ready) await new Promise((r) => setTimeout(r, 1000));
}
if (!ready) {
  process.stderr.write("API or mock gateway did not come up within 60 s — stopping.\n");
  await stop(1);
}
process.stdout.write(
  `E2E stack ready: API http://127.0.0.1:4000 · mock gateway :4010 · Postgres :${String(PORT)} (Ctrl+C to stop)\n`,
);
setInterval(() => undefined, 1 << 30);
