import { existsSync } from "node:fs";
import { defineConfig } from "prisma/config";

// Local dev reads backend/.env. On the server release.sh exports shared/backend.env before `migrate deploy`.
if (!process.env.DATABASE_URL && existsSync(".env")) process.loadEnvFile(".env");

export default defineConfig({
  schema: "prisma/schema.prisma",
  migrations: { path: "prisma/migrations", seed: "tsx --env-file=.env prisma/seed.ts" },
  // Not env("DATABASE_URL"): that throws while merely loading the config, which breaks `prisma generate`
  // (postinstall) in CI build jobs that have no database. migrate/studio still fail clearly on an empty URL.
  datasource: { url: process.env.DATABASE_URL ?? "" },
});
