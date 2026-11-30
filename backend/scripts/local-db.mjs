// Zero-setup local PostgreSQL 16 (same major as production) — no Docker or admin rights needed.
// `pnpm db:local` → postgres://yolmo:yolmo@localhost:5433/yolmo, data kept in backend/.pgdata (git-ignored).
// Ctrl+C stops it. Docker users can use `pnpm db:up` instead (same port and credentials).
import EmbeddedPostgres from "embedded-postgres";
import { existsSync } from "node:fs";
import { resolve } from "node:path";

const dir = resolve(".pgdata");
const fresh = !existsSync(resolve(dir, "PG_VERSION"));
const pg = new EmbeddedPostgres({
  databaseDir: dir,
  user: "yolmo",
  password: "yolmo",
  port: 5433,
  persistent: true,
  onLog: () => undefined,
  // UTF-8 is required for Nepali text; Windows would otherwise default to WIN1252.
  initdbFlags: ["--encoding=UTF8", "--locale=C"],
});

if (fresh) await pg.initialise();
await pg.start();
for (const db of ["yolmo", "yolmo_test"]) {
  try {
    await pg.createDatabase(db);
  } catch {
    /* already exists */
  }
}
process.stdout.write("PostgreSQL 16 ready on postgres://yolmo:yolmo@localhost:5433/yolmo (Ctrl+C to stop)\n");

const stop = async () => {
  await pg.stop();
  process.exit(0);
};
process.on("SIGINT", () => void stop());
process.on("SIGTERM", () => void stop());
setInterval(() => undefined, 1 << 30);
