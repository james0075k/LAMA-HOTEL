---
name: yolmo-architecture
description: Use for any structural decision on Yolmo Hotel — folder layout, new backend module, API route, Prisma schema change, auth/RBAC, caching, background jobs, error handling, env config, or calling the backend from the Next.js frontend.
---
# Architecture rules
Source of truth: `docs/ARCHITECTURE.md`. If you need to deviate, update that doc in the same PR and say why.

## Backend module recipe (`backend/src/modules/<name>/`)
```
schema.ts      Zod: create/update/query/params + response DTOs (export types with z.infer)
repo.ts        Prisma calls only. Accepts a tx client param for transactions.
service.ts     Business rules. Throws AppError. No req/res. Pure where possible.
controller.ts  Parse (validate middleware already ran) → call service → shape response.
routes.ts      Router: path, validate(schema), auth, rbac(roles), controller.
<name>.test.ts Integration tests via Supertest against test DB.
```
Register in `app.ts` under `/v1`. Add to OpenAPI registry. Regenerate frontend client.

## Conventions
- IDs: cuid. Booking refs: `YLM-` + 5 chars Crockford base32 (no 0/O/1/I).
- Money: integer paisa, helper `lib/money.ts` (`toPaisa`, `formatNPR`, `applyPercent` with banker's rounding).
- Dates: `@db.Date` for nights; nights = [checkIn, checkOut). Use date-fns + date-fns-tz, zone `Asia/Kathmandu`. BS conversion in one util.
- Localised content stored as Json `{ en: string, ne?: string }`; API takes `?locale=` and falls back to en.
- Pagination: cursor-based `?cursor&limit≤50`, response `{ data, nextCursor }`.
- Errors: `throw new AppError('ROOM_UNAVAILABLE', 409, msg)`; codes listed in `lib/errors.ts` enum.
- Transactions: `prisma.$transaction(async tx => …, { isolationLevel: 'Serializable' })` only where needed (holds, payments); retry P2034 up to 3×.
- Cache: Redis `cache.wrap(key, ttl, fn)`; bust by tag on admin mutation; never cache availability/prices.
- Jobs: BullMQ queue per concern; jobs idempotent; retries with exponential backoff; failures visible in admin.
- Env: add to `config/env.ts` Zod schema AND `.env.example` AND DEPLOYMENT.md env list.

## Frontend ↔ backend
- Browser code calls relative `/v1/...` only (same-origin). Server Components call `${API_INTERNAL_URL}/...` via `lib/api-client.ts`
  with `next: { revalidate, tags }`. Never hard-code hosts; never call `api.yolmohotel.com` from the browser.
- `next.config.ts`: `output: 'standalone'`; if `API_PROXY_TARGET` is set (Vercel preview) add rewrite `/v1/:path*` → target.
  Redis `cacheHandler` when `REDIS_URL` is set (Hostinger), default otherwise.
- Client components use TanStack Query; admin mutations send the CSRF header from the cookie.
- After admin mutation, backend POSTs to each URL in `REVALIDATE_TARGETS` (`/api/revalidate`, secret + tags).
- Hosting-agnostic code only: no `@vercel/*` runtime packages, no Edge-only APIs, no platform cron — jobs live in the BullMQ worker.
- `/v1/healthz` returns `{ status, version: RELEASE_SHA }` — the deploy script depends on it.

## Schema changes
Expand → migrate → contract. Never rename/drop a column in the same deploy that stops using it. Name migrations clearly.
