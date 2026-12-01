# System Architecture — Yolmo Hotel

## 1. High-level view
```
                    Guests (mobile-first: Nepal, India, global)          Google / AI assistants
                                   │ HTTPS                                (schema, llms.txt)
                                   ▼
 ┌──────────────────────── Hostinger VPS (Ubuntu 24.04, KVM 2+) — PRODUCTION + STAGING ─────────────────────────┐
 │  Nginx (TLS, HTTP/2, gzip/brotli, caching of /_next/static, rate limits)                                      │
 │    yolmohotel.com ──────────▶ PM2 "web"     Next.js standalone (cluster ×2)  :3000                          │
 │    api.yolmohotel.com ──────▶ PM2 "api"     Express API (cluster ×2)         :4000                          │
 │                               PM2 "worker"  BullMQ jobs (holds, emails, reports) — fork ×1                    │
 │    staging.yolmohotel.com ──▶ PM2 "web-stg" :3100   staging-api.… ──▶ PM2 "api-stg" :4100 (basic auth)      │
 │                                                                                                               │
 │  PostgreSQL 16  (yolmo_prod, yolmo_staging)    Redis 7 (db0 prod cache+queues+ISR, db1 staging)              │
 │  Nightly encrypted pg_dump → off-site (B2/R2) · weekly Hostinger snapshot                                     │
 └───────────────────────────────────────────────────────────────────────────────────────────────────────────────┘
          ▲ deploy (GitHub Actions: build in CI → upload release → migrate → switch symlink → reload → smoke test)
          │
 GitHub ──┤
          └▶ Vercel (CLIENT PREVIEW ONLY) — frontend build of `develop`, noindex + password, calls staging-api.yolmohotel.com

 External: Khalti · eSewa · card gateway · Resend (email) · Cloudinary (media) · Sentry · Open-Meteo · Google Maps
```

**Why one VPS for everything?** Cheapest reliable setup for a single hotel, full control, everything in Nepal-friendly
hosting the team already uses. Next.js runs as a normal Node server (`output: 'standalone'`), so nothing depends on Vercel.

**Why Vercel at all?** A friendly, always-up URL to show the client progress on every merge to `develop`.
It only renders the frontend; all data comes from the Hostinger **staging** API, so preview never touches production data.
Note: Vercel's free Hobby plan is for non-commercial use — for client work use a Pro seat, or switch the showcase to
`preview.yolmohotel.com` on Hostinger (same pipeline, see DEPLOYMENT §C).

**Why PostgreSQL + Prisma (not MongoDB/Mongoose)?**
| Need | PostgreSQL + Prisma | MongoDB + Mongoose |
|---|---|---|
| Make double booking impossible | Unique `(roomId, date)` + ACID transaction, built in | Needs replica set for transactions (self-managed on VPS) |
| Relational data (room → nights → booking → payments → refunds) | Native joins, foreign keys | Manual `$lookup`, references can drift |
| Reports (occupancy, ADR, RevPAR, revenue by source) | Plain SQL aggregates | Aggregation pipelines, more code |
| Type safety + migrations | Generated types, versioned migrations | Schemas in code, no migration history by default |
| Flexible content (page blocks, translations) | `Json` columns cover it | Natural fit |
Decision: PostgreSQL. The only Mongo advantage (flexible documents) is covered by Postgres `Json` columns.

### Sizing
Hostinger **KVM 2** (2 vCPU, 8 GB RAM, NVMe) runs prod + staging comfortably at hotel traffic. Builds happen in GitHub
Actions, not on the VPS, so the server never runs out of memory during deploys. Move to KVM 4 if staging load tests show
p95 creeping up.

### Versions pinned in Phase 1 (2026-11-30)
| Package | Pinned | Why |
|---|---|---|
| pnpm | 9.15.9 (`packageManager`) | matches CI; corepack fetches it on the VPS |
| next / eslint-config-next | 15.5.x | stack decision (CLAUDE.md §4); Next 16 = separate decision |
| next-intl | 4.13.4 exact | ≥ 4.13.5 deprecates `setRequestLocale` in favour of Next 16 `next/root-params` |
| @fortedigital/nextjs-cache-handler | 2.5.x | 3.x requires Next 16 |
| prisma / @prisma/client / @prisma/adapter-pg | 7.10.1 | npm `latest` tag currently points at an 8.0 RC |
| typescript | ~6.0 | typescript-eslint supports < 6.1 (TS 7 is out) |
| eslint (frontend) | 9 | eslint-config-next 15 does not support ESLint 10 |
Prisma 7 notes: the DB URL lives in `backend/prisma.config.ts` (not the schema); the client is generated into
`backend/src/generated/prisma` and bundled by tsup; queries go through the `pg` driver adapter.

## 2. Frontend (`/frontend`)
```
frontend/
├─ src/app/
│  ├─ [locale]/                     ← en | ne (next-intl)
│  │  ├─ (site)/
│  │  │  ├─ page.tsx                ← Home
│  │  │  ├─ rooms/page.tsx  rooms/[slug]/page.tsx
│  │  │  ├─ tea-lounge/page.tsx     ← Tea lounge & tasting experience, masterclass
│  │  │  ├─ dining/page.tsx         ← breakfast, lunch & dinner, open BBQ
│  │  │  ├─ private-dining-events/page.tsx
│  │  │  ├─ experiences/page.tsx  experiences/[slug]/page.tsx  ← Things to do in Ilam
│  │  │  ├─ magic-of-ilam/page.tsx  ← destination story (GEO gold)
│  │  │  ├─ offers/page.tsx  gift-vouchers/page.tsx
│  │  │  ├─ journal/page.tsx  journal/[slug]/page.tsx  ← blog (SEO)
│  │  │  ├─ faq/page.tsx  about/page.tsx  contact/page.tsx  getting-here/page.tsx
│  │  │  └─ legal/(privacy|terms|cancellation)/page.tsx
│  │  ├─ book/                      ← booking flow: search → select → details → pay → confirmed
│  │  └─ my-booking/[ref]/          ← manage booking (magic link)
│  ├─ admin/                        ← NOT localized; auth-guarded by middleware
│  │  ├─ login/  (dashboard)/ bookings/ calendar/ rooms/ rates/ experiences/
│  │  ├─ dining-events/ guests/ reviews/ content/ media/ offers/ settings/ users/ audit/
│  ├─ api/revalidate/route.ts       ← backend calls this to refresh ISR after admin edits
│  ├─ sitemap.ts robots.ts manifest.ts  llms.txt/route.ts  opengraph-image.tsx
├─ src/components/{ui,layout,sections,booking,admin}/
├─ src/lib/{api-client.ts, schemas/, seo/, analytics.ts, format.ts}
├─ src/styles/tokens.css            ← from DESIGN_SYSTEM.md
├─ messages/{en,ne}.json
└─ tests/{unit,e2e}/
```
- **API calls:** browser → same-origin `/v1/*` (Nginx on Hostinger, Next rewrite on Vercel preview); Server Components →
  `API_INTERNAL_URL` (localhost on the VPS). No CORS for the browser, no third-party cookies.
- **Rendering:** marketing pages = static + ISR (`revalidate` on admin publish via `/api/revalidate`).
  Availability/prices = client fetch (never cached). Admin = client components + TanStack Query.
- **Forms:** React Hook Form + Zod (schemas shared via `src/lib/schemas`, mirrored in backend).
- **State:** URL search params for booking search (shareable links), Zustand only for the booking cart.
- **Images:** `next/image` with Cloudinary loader (keeps image work off the VPS CPU), AVIF/WebP, blur placeholders, `priority` on hero only.
- **Self-hosting config:** `output: 'standalone'`; ISR/data cache shared across PM2 instances via a Redis `cacheHandler`
  (`@fortedigital/nextjs-cache-handler` or equivalent) so `revalidateTag` works on every instance; `sharp` installed.
  No Vercel-only APIs. `NEXT_PUBLIC_ENV` = local | preview | staging | production (preview/staging force noindex + banner).

### Frontend libraries (and why)
| Concern | Library | Notes |
|---|---|---|
| UI primitives | shadcn/ui (Radix) + Tailwind v4 | Accessible, owned code, themed with our tokens |
| UI motion | Motion (`motion/react`) with `LazyMotion` + `domAnimation`, `m.*` components | ~5 KB initial; layout + gesture animations, page transitions |
| Scroll stories | GSAP + ScrollTrigger + `@gsap/react` (`useGSAP`) | Only hero fog, Magic of Ilam, room gallery reveal; dynamically imported |
| Smooth scroll | Lenis (`lenis/react`) | Public site only; synced with GSAP ticker; off for reduced motion and inside modals |
| Micro-animations | dotLottie (`@lottiefiles/dotlottie-react`) | Tea steam, booking success; lazy, < 40 KB each |
| Icons | lucide-react + copied-in lucide-animated icons (built on Motion) | One icon language; animated only on hover/focus/confirm |
| Carousel / lightbox | Embla Carousel (+ autoplay, wheel gestures) / yet-another-react-lightbox | Swipe, keyboard, a11y |
| Data & forms | TanStack Query, React Hook Form + Zod, Zustand | |
| Admin | TanStack Table, Recharts, Tiptap, Sonner, react-day-picker + nepali-date-converter | |

## 3. Backend (`/backend`)
```
backend/
├─ src/
│  ├─ server.ts  app.ts             ← helmet, cors(allowlist), compression, pino-http, rate limit
│  ├─ config/env.ts                 ← Zod-validated env; app refuses to boot if invalid
│  ├─ modules/<feature>/            ← routes.ts · controller.ts · service.ts · repo.ts · schema.ts · *.test.ts
│  │   auth, users, rooms, rates, availability, bookings, payments, experiences,
│  │   dining, events, guests, reviews, content, media, offers, vouchers, newsletter, reports, settings
│  ├─ jobs/                         ← BullMQ workers: expire-holds, send-email, review-request, reports
│  ├─ lib/{prisma.ts, redis.ts, errors.ts, money.ts, dates.ts, mailer.ts, logger.ts}
│  └─ middleware/{auth.ts, rbac.ts, validate.ts, error-handler.ts, idempotency.ts}
├─ prisma/{schema.prisma, migrations/, seed.ts}
├─ tests/{integration, fixtures}
└─ docker-compose.yml (postgres, redis, mailpit)
```
Layering rule: **route → controller (HTTP only) → service (business rules) → repo (Prisma)**.
Services never touch `req/res`; controllers never call Prisma.

### Error contract (every error response)
```json
{ "error": { "code": "ROOM_UNAVAILABLE", "message": "Deluxe Tea Garden View is sold out for 12–14 Mar.", "requestId": "req_8f2..." } }
```
Typed `AppError(code, httpStatus, message, details?)`; unknown errors → 500 with requestId, full
stack only in logs/Sentry.

## 4. Data model (Prisma, abridged)
```prisma
model User        { id String @id @default(cuid()) email String @unique passwordHash String name String role Role @default(FRONT_DESK) twoFactorSecret String? lastLoginAt DateTime? createdAt DateTime @default(now()) }
enum  Role        { OWNER MANAGER FRONT_DESK CONTENT_EDITOR }

model RoomType    { id String @id @default(cuid()) slug String @unique name Json /* {en,ne} */ description Json sizeM2 Int maxAdults Int maxChildren Int bedType String view String amenities String[] images Media[] baseRatePaisa Int sortOrder Int isActive Boolean @default(true) rooms Room[] ratePlans RatePlan[] }
model Room        { id String @id @default(cuid()) number String @unique roomTypeId String roomType RoomType @relation(fields:[roomTypeId], references:[id]) status RoomStatus @default(ACTIVE) nights RoomNight[] }
model RoomNight   { id String @id @default(cuid()) roomId String date DateTime @db.Date bookingId String? holdExpiresAt DateTime? room Room @relation(fields:[roomId], references:[id]) @@unique([roomId, date]) }   // ← inventory lock row
model RatePlan    { id String @id @default(cuid()) roomTypeId String name Json refundable Boolean breakfastIncluded Boolean cancellationDays Int minNights Int @default(1) }
model RateOverride{ id String @id @default(cuid()) ratePlanId String date DateTime @db.Date pricePaisa Int closed Boolean @default(false) @@unique([ratePlanId, date]) }

model Guest       { id String @id @default(cuid()) email String name String phone String? country String? marketingOptIn Boolean @default(false) bookings Booking[] @@index([email]) }
model Booking     { id String @id @default(cuid()) ref String @unique /* YLM-7K3Q9 */ guestId String status BookingStatus checkIn DateTime @db.Date checkOut DateTime @db.Date adults Int children Int currency String totalPaisa Int taxPaisa Int discountPaisa Int promoCodeId String? source String /* direct|walkin|ota */ notes String? items BookingItem[] payments Payment[] createdAt DateTime @default(now()) }
enum  BookingStatus { HOLD PENDING_PAYMENT CONFIRMED CHECKED_IN CHECKED_OUT CANCELLED NO_SHOW EXPIRED }
model BookingItem { id String @id @default(cuid()) bookingId String kind ItemKind /* ROOM|EXPERIENCE|ADDON */ refId String qty Int unitPaisa Int meta Json? }
model Payment     { id String @id @default(cuid()) bookingId String provider Provider /* KHALTI|ESEWA|CARD|CASH */ providerRef String? amountPaisa Int status PaymentStatus idempotencyKey String @unique raw Json? createdAt DateTime @default(now()) }

model Experience  { id String @id @default(cuid()) slug String @unique name Json summary Json body Json durationMin Int pricePaisa Int maxGuests Int category String /* tea|cheese|nature|culture */ isHotelRun Boolean images Media[] slots ExperienceSlot[] }
model ExperienceSlot { id String @id @default(cuid()) experienceId String startsAt DateTime capacity Int booked Int @default(0) @@unique([experienceId, startsAt]) }
model EventInquiry{ id String @id @default(cuid()) type String /* wedding|corporate|private-dining|birthday */ date DateTime? guests Int name String email String phone String message String status String @default("NEW") createdAt DateTime @default(now()) }
model DiningReservation { id String @id @default(cuid()) date DateTime meal String /* breakfast|lunch|dinner|bbq */ guests Int name String phone String status String @default("REQUESTED") }

model Review      { id String @id @default(cuid()) bookingId String? author String country String? rating Int title String body String source String /* direct|google|tripadvisor */ published Boolean @default(false) createdAt DateTime @default(now()) }
model Faq         { id String @id @default(cuid()) question Json answer Json category String sortOrder Int published Boolean @default(true) }
model ContentBlock{ id String @id @default(cuid()) page String key String value Json updatedById String? @@unique([page, key]) }
model Post        { id String @id @default(cuid()) slug String @unique title Json excerpt Json body Json cover String? publishedAt DateTime? authorName String }
model Media       { id String @id @default(cuid()) publicId String url String alt Json width Int height Int }
model PromoCode   { id String @id @default(cuid()) code String @unique percentOff Int? amountOffPaisa Int? validFrom DateTime validTo DateTime maxUses Int? used Int @default(0) influencer String? }
model GiftVoucher { id String @id @default(cuid()) code String @unique amountPaisa Int balancePaisa Int buyerEmail String recipientName String message String? expiresAt DateTime }
model Subscriber  { id String @id @default(cuid()) email String @unique locale String confirmedAt DateTime? }
model AuditLog    { id String @id @default(cuid()) userId String action String entity String entityId String diff Json createdAt DateTime @default(now()) }
model Setting     { key String @id value Json }
```

## 5. Booking engine — no double bookings
1. `GET /v1/availability?checkIn&checkOut&adults&children` → per room type: free rooms count, nightly
   prices (RateOverride ?? base), total incl. 13% VAT + service charge (from Settings), rules (minNights).
2. `POST /v1/bookings/hold` (Idempotency-Key header) → **one transaction**: create the Booking (`HOLD`,
   `holdExpiresAt = now + holdMinutes`) → for each candidate room `INSERT RoomNight(roomId, date, bookingId,
   holdExpiresAt) … ON CONFLICT DO NOTHING` for every night. The `@@unique([roomId,date])` constraint makes a race
   impossible: a concurrent claim of the same night waits for the other transaction and then inserts nothing → that
   room is skipped (partial claims undone) → next free room → none left = `ROOM_UNAVAILABLE` (whole transaction rolls
   back). A night is **taken** when its row exists and `holdExpiresAt` is null (confirmed) or in the future (held).
   Rows of expired holds are cleared for the requested dates inside the same transaction, so a lapsed hold never
   blocks the next guest even before the worker runs. Retrying with the same Idempotency-Key returns the same booking.
3. `POST /v1/bookings/:ref/checkout` (Idempotency-Key) → guest details + chosen provider → Payment row (PENDING),
   hold restarted from now → returns a redirect URL (Khalti, card) or a signed form to POST (eSewa). A 100 % discount
   confirms without a payment. Full payment at booking (owner decision 2026-12-01).
4. Gateway returns → `GET /v1/payments/{khalti|esewa|card}/return` → **server-side verify** with the provider's
   lookup / status API (never trust the redirect query; amount must match) → one transaction: Payment PAID (conditional
   update = idempotent), Booking CONFIRMED, clear holdExpiresAt → confirmation email + staff alert → 303 to
   `/book/confirmation`. If the hold had expired, the same nights/seats are re-claimed; if they're gone the payment is
   kept and the booking becomes `NEEDS_ATTENTION` (staff alerted). A second payment for a confirmed booking alerts staff.
5. `expire-holds` every minute (BullMQ job scheduler in the worker; an interval in the API when there's no Redis):
   Booking `HOLD|PENDING_PAYMENT` with `holdExpiresAt < now` → `EXPIRED` (conditional update), delete its RoomNight
   rows, give experience places back. Idempotent.
7. Cancellation (`POST /v1/bookings/:ref/cancel`, magic-link token = HMAC of the ref): full refund until the rate
   plan's deadline (`cancellationDays` before check-in at check-in time, Nepal time; experiences 24 h before start),
   nothing after; non-refundable plans refund nothing. Refunds are recorded as negative PENDING Payment rows for staff
   to send through the gateway (admin, Phase 6). Unpaid holds can be released by the guest.
6. Experience slots: `UPDATE ExperienceSlot SET booked = booked + :n WHERE id=:id AND booked + :n <= capacity`
   → 0 rows affected = sold out.

Payment specifics: Khalti ePayment v2 (`/epayment/initiate/` → `/epayment/lookup/`), eSewa ePay v2
(HMAC-SHA256 signed form; verify with status-check API), cards via the chosen gateway's hosted page.
All amounts sent in the provider's unit (Khalti = paisa, eSewa = rupees). Every callback is
idempotent (keyed by `idempotencyKey`).

## 6. API surface (v1)
Public: `GET /rooms`, `GET /rooms/:slug`, `GET /availability`, `POST /bookings/hold`,
`POST /bookings/:ref/checkout`, `GET /bookings/:ref` (with email token), `POST /bookings/:ref/cancel`,
`GET /experiences`, `GET /experiences/:slug/slots`, `POST /experiences/:slug/book`,
`POST /dining/reservations`, `POST /events/inquiries`, `GET /reviews`, `GET /faqs`, `GET /content/:page`,
`GET /posts`, `GET /posts/:slug`, `POST /newsletter`, `POST /vouchers/purchase`, `POST /promo/validate`,
`GET /weather` (cached Open-Meteo for Ilam), payment callbacks/webhooks.
Admin (`/admin/*`, JWT + RBAC): CRUD for everything above + `GET /admin/calendar`,
`GET /admin/reports/{occupancy,revenue,adr,revpar,sources}`, `POST /admin/bookings` (walk-in / phone),
`PATCH /admin/bookings/:id/status`, CSV export, `GET /admin/audit`.
OpenAPI spec generated from Zod (`zod-to-openapi`) at `/v1/docs` (admin-only in prod).

## 7. Security
- Auth: email + password (argon2id), access JWT 15 min + refresh 7 days, **httpOnly Secure SameSite=Lax first-party
  cookies** (browser always calls same-origin `/v1`, see DEPLOYMENT §A), refresh rotation, optional TOTP 2FA for OWNER/MANAGER. Login rate limit 5/15 min/IP.
- RBAC matrix in `src/lib/rbac.ts` (Phase 6 adds bookings, refunds, rates, offers, guests, reports; staff guide in docs/STAFF_GUIDE.md); every admin mutation writes `AuditLog`.
- PATCH bodies use `patchOf()` (lib/patch-schema.ts): `.partial()` re-applied `.default()`s and silently reset unsent fields.
- Helmet + strict CSP (frontend via `next.config` headers), CORS allowlist, CSRF double-submit on
  cookie-auth mutations, input validation everywhere, Prisma (no raw SQL without `$queryRaw` tagged templates).
- Guest PII: minimal fields, encrypted backups, privacy page, data-deletion request endpoint.
- Uploads: signed Cloudinary uploads only from admin; MIME + size checks.
- Dependabot + `pnpm audit` in CI; secrets in Vercel/GitHub/VPS env only.

## 8. Performance budgets
LCP < 2.0s on 4G Moto G-class, CLS < 0.05, INP < 150ms, JS per route < 120 KB gz, hero image < 180 KB,
API p95 < 250 ms (availability < 400 ms). Redis caches room lists/content (bust on admin edit).

## 9. Observability
pino JSON logs → PM2 log rotate; Sentry (frontend + backend, release tagged by git SHA);
`/healthz` (liveness) and `/readyz` (DB + Redis) endpoints; UptimeRobot on site + API;
daily ops email to owner (arrivals, departures, revenue).

## 12. Backend as built in Phase 3 (2026-11-30)
**Request pipeline:** request id → pino → helmet → CORS allowlist → JSON 100 kb → cookies → `/v1` rate limit (Redis store,
fails open) → `authenticate` (access-token cookie → `req.user`, re-checks user + session every request) → module routers → error contract.

**`route()` helper (`src/lib/http.ts`)** — one call per endpoint declares path, Zod params/query/body, access
(`publicRoute` or `adminRoute(permission)`), and response schema. It validates input (400 + field paths), enforces sign-in, the RBAC
permission and CSRF on staff mutations, **parses the response through its schema** (unknown fields such as `passwordHash` can't
leak), and registers the path in OpenAPI. The inline handler is the controller: it only calls the service. Small modules (audit,
content, posts, reviews, events, dining, newsletter, media) keep schema + repo + service + routes in one file; larger ones (auth,
users, settings, rooms, experiences, faqs) use separate files. Layering is unchanged: handler → service → repo (Prisma).

**Auth:** argon2id (OWASP params) · access JWT 15 min in `<prefix>_at` (httpOnly, SameSite=Lax, Secure in production) ·
opaque refresh token in `<prefix>_rt` (path `/v1/auth`, stored as sha256, **single use**: re-use revokes the whole token family) ·
`<prefix>_csrf` readable cookie echoed as `X-CSRF-Token` (double submit) · 5 failed logins / 15 min / IP · optional TOTP
(secret AES-256-GCM encrypted with `TOTP_ENC_KEY`) · password change signs out other devices · disabling a user or changing their
role revokes their sessions immediately · the last active owner can't be removed. RBAC matrix: `src/lib/rbac.ts`.

**Redis is optional outside production** (env refuses to boot without it in production): without it the API uses an in-memory
cache and rate limits and sends mail inline; `/v1/readyz` reports `redis: "skipped"`. With it: Redis cache with tag busting,
Redis rate-limit store, BullMQ `mail` queue consumed by the PM2 worker. Every admin mutation writes `AuditLog`, busts cache tags and
POSTs the tags to each `REVALIDATE_TARGETS` frontend.

**OpenAPI:** `GET /v1/docs` (public outside production, staff-only in production). `pnpm openapi` (backend) writes
`backend/openapi.json` and `frontend/src/lib/api/schema.d.ts`; CI fails if either is stale. Frontend uses `openapi-fetch`
(`frontend/src/lib/api/client.ts`): `serverApi(API_INTERNAL_URL)` in Server Components, `browserApi()` (same-origin + CSRF) in the browser.

**Database encoding:** PostgreSQL databases MUST be UTF-8 (Nepali text). Windows defaults to WIN1252 — embedded Postgres is
initialised with `--encoding=UTF8 --locale=C`, and a test asserts `server_encoding = UTF8`.

**Tests:** `pnpm test` starts a throwaway embedded PostgreSQL 16 (no Docker) unless `DATABASE_URL` is given (CI service), applies
migrations, truncates tables between tests. Security tests are generated from the OpenAPI document: every staff endpoint must
401 anonymous callers and 403 mutations without CSRF.
