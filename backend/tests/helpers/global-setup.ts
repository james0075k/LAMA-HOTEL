// Starts a throwaway PostgreSQL 16 for the test run (no Docker needed) unless DATABASE_URL is provided (CI service).
// Then applies migrations, so tests always run against the real schema.
import { execFileSync } from "node:child_process";
import { mkdtempSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import EmbeddedPostgres from "embedded-postgres";

let pg: EmbeddedPostgres | undefined;
let dir: string | undefined;

export async function setup(): Promise<void> {
  if (!process.env.TEST_DATABASE_URL) {
    if (process.env.CI && process.env.DATABASE_URL) {
      process.env.TEST_DATABASE_URL = process.env.DATABASE_URL;
    } else {
      dir = mkdtempSync(join(tmpdir(), "yolmo-test-pg-"));
      const port = 54_000 + Math.floor(Math.random() * 900);
      pg = new EmbeddedPostgres({
        databaseDir: dir,
        user: "yolmo",
        password: "yolmo",
        port,
        persistent: false,
        onLog: () => undefined,
        // UTF-8 is required for Nepali text; Windows would otherwise default to WIN1252.
        initdbFlags: ["--encoding=UTF8", "--locale=C"],
      });
      await pg.initialise();
      await pg.start();
      await pg.createDatabase("yolmo_test");
      process.env.TEST_DATABASE_URL = `postgresql://yolmo:yolmo@localhost:${String(port)}/yolmo_test`;
    }
  }
  // Forked test workers inherit process.env from here.
  process.env.DATABASE_URL = process.env.TEST_DATABASE_URL;
  const prisma = join("node_modules", ".bin", process.platform === "win32" ? "prisma.cmd" : "prisma");
  execFileSync(prisma, ["migrate", "deploy"], {
    env: process.env,
    stdio: "pipe",
    shell: process.platform === "win32",
  });
}

export async function teardown(): Promise<void> {
  await pg?.stop();
  if (dir) rmSync(dir, { recursive: true, force: true });
}
