# backend — Express 5 + Prisma 7 + PostgreSQL 16 + Redis 7

API for Yolmo Hotel. Rules: `../CLAUDE.md` · structure: `../docs/ARCHITECTURE.md` §3–5.

## Quick start (Windows PowerShell)
```powershell
corepack enable                 # once; uses the pnpm version pinned in package.json
Copy-Item .env.example .env
pnpm install                    # also runs `prisma generate`
pnpm db:up                      # Docker Desktop: postgres:16, redis:7, mailpit (http://localhost:8025)
pnpm db:migrate                 # apply migrations to the local DB
pnpm dev                        # http://localhost:4000/v1/healthz
pnpm dev:worker                 # background worker (BullMQ queues arrive in Phase 3/5)
```

## Scripts
| Script | Does |
|---|---|
| `pnpm check` | lint → typecheck → test → build (the zero-error gate) |
| `pnpm test` / `test:watch` | Vitest + Supertest |
| `pnpm build` | tsup → `dist/server.js` + `dist/worker.js`; embeds `RELEASE_SHA` |
| `pnpm db:migrate` / `db:deploy` / `db:seed` / `db:studio` | Prisma |

## Endpoints so far
- `GET /v1/healthz` → `{ status, version }` — liveness; deploy smoke test checks `version` = new git SHA.
- `GET /v1/readyz` → 200 when Postgres and Redis answer within 2 s, else 503 (error contract).

## Notes
- Prisma 7: connection URL lives in `prisma.config.ts` (not the schema); the client is generated into
  `src/generated/prisma` (git-ignored) and uses the `pg` driver adapter. `prisma` is a runtime dependency so
  `migrate deploy` runs on the VPS after `pnpm install --prod`.
- Env is validated by Zod in `src/config/env.ts`; the app refuses to boot when it is invalid.
- Rate limit is in-memory per PM2 instance for now; it moves to a Redis store in Phase 3.
