# backend — Express 5 + Prisma 7 + PostgreSQL 16 (+ Redis 7)

API for Yolmo Hotel. Rules: `../CLAUDE.md` · design: `../docs/ARCHITECTURE.md` §3–7 and §12 (as built).

## Quick start (Windows PowerShell, no Docker needed)

```powershell
corepack enable                 # once; uses the pnpm version pinned in package.json
Copy-Item .env.example .env
pnpm install                    # also runs `prisma generate`
pnpm db:local                   # terminal 1: PostgreSQL 16 on :5433 (data in .pgdata, UTF-8). Docker users: pnpm db:up
pnpm db:deploy                  # apply migrations
pnpm db:seed                    # owner account + placeholder rooms/experiences/FAQs (marked [[TODO]])
pnpm dev                        # terminal 2: http://localhost:4000/v1/healthz · spec: /v1/docs
```

Sign in at `POST /v1/auth/login` with `SEED_OWNER_EMAIL` / `SEED_OWNER_PASSWORD` from `.env`.
Without `REDIS_URL` the API runs in degraded mode on purpose (memory cache/rate limits, mail sent inline or logged).

## Scripts

| Script                                                    | Does                                                                                             |
| --------------------------------------------------------- | ------------------------------------------------------------------------------------------------ |
| `pnpm check`                                              | lint → typecheck → test → build (the zero-error gate)                                            |
| `pnpm test`                                               | unit + integration tests on a throwaway embedded PostgreSQL 16 (CI uses its Postgres service)    |
| `pnpm exec vitest run --coverage`                         | coverage report; gate: 85 % lines/statements/functions, 75 % branches                            |
| `pnpm openapi`                                            | regenerate `openapi.json` + `../frontend/src/lib/api/schema.d.ts` (commit both; CI checks drift) |
| `pnpm db:local` / `db:up`                                 | local Postgres (embedded / Docker) on port 5433                                                  |
| `pnpm db:migrate` / `db:deploy` / `db:seed` / `db:studio` | Prisma                                                                                           |
| `pnpm build`                                              | tsup → `dist/server.js` + `dist/worker.js`; embeds `RELEASE_SHA`                                 |

## Modules (`src/modules`)

auth · users (staff) · audit · settings · health · rooms · rates · experiences · faqs · content · posts (journal) ·
reviews · events (enquiries) · dining (table requests) · newsletter (double opt-in) · media (signed Cloudinary uploads) ·
sitemap · **bookings** (availability, holds, checkout, cancel) · **payments** (Khalti, eSewa, card — verified server-side) ·
admin-bookings (bookings, calendar, refunds) · admin-ops (dashboard, reports, guests, experience slots, promo codes,
vouchers). Background job: `src/jobs/maintenance.ts` (expire holds every minute).

Booking flow and status lifecycle: `../docs/diagrams/02-booking-sequence.svg`, `../docs/diagrams/03-booking-states.svg`.

## Adding an endpoint

1. Zod schemas (`.meta({ id })` for named OpenAPI components).
2. `publicRoute(router, spec, handler)` or `adminRoute(router, csrfCookie, "permission:name", spec, handler)` — see `src/lib/http.ts`.
3. Service + repo; audit + `invalidate(ctx, tags)` on admin mutations.
4. Integration test in `tests/integration` (`makeTestApp`, `asRole`, typed `json()`/`body()`/`rows()`/`err()` helpers).
5. `pnpm openapi`, commit the regenerated files. The OpenAPI-driven security test covers 401/CSRF for staff endpoints automatically.

## Notes

- Prisma 7: URL in `prisma.config.ts`; client generated into `src/generated/prisma` (git-ignored), `pg` driver adapter.
- Databases must be **UTF-8** (Nepali text) — see `../docs/DEPLOYMENT.md`.
- Seed data never invents facts: unconfirmed text is `[[TODO: …]]`; seeded prices/sizes/durations are placeholders.
