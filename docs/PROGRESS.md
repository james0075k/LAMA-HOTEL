# Progress log
Claude Code: add an entry at the end of every task. Newest at the top. Keep it short.

## Current phase: 8 — QA hardening (local part, user-approved 2026-12-03) · Phase 7 exit + Phases 1–8 merge wait for staging
**Next action:** browser checks with the local stack (offline, slow 3G, no JS, back button in checkout, currency switch
mid-flow), then k6 + ZAP scripts ready for staging. Decide: failed emails visible in admin?
**Blockers:** domain + Hostinger VPS (IP), GitHub repo, Vercel decision, payment merchant keys, business facts — owner
will answer later (2026-11-30). Phase 7 exit (Lighthouse ≥ 95 under CI, Rich Results) and most of Phase 8 need staging.
Phases 2, 3 and 8 were started before the previous phase's exit criteria were green — **user approved**.

---
### 2026-12-05 — Committed Phase 8 work, Vercel preview ready (branch feature/phase-8-qa)
- Gate green both apps (backend 276 tests, frontend 188). The new dark-theme guard caught 3 gold fills using `text-ink`
  (admin rates cell, admin skip link, styleguide swatch) → `text-on-gold`. Lint fix in `theme.test.tsx`.
- Added `frontend/vercel.json` (pnpm install, `bom1`, skip `main`); DEPLOYMENT §E updated. Verified a preview-env build
  with the API unreachable succeeds.
- Still blocked for an actual Vercel deploy: no GitHub remote, staging API on Hostinger not live, develop not merged.

---
### 2026-12-04 — Contact details, map pin and social media from admin (branch feature/phase-8-qa)
- Backend `hotel` settings: + `phone2`, `mapZoom` (default 15), `mapPlaceUrl` (https Google Maps link only). New
  `social` group (Instagram, Facebook, TikTok, YouTube, Tripadvisor, Google reviews): https on the platform's own
  domain only — rejects `javascript:`, http and look-alike hosts. New fields have defaults, so hotel details saved
  under the old schema still load (before: a stricter schema would have dropped them to placeholders). Public
  settings include `social`. OpenAPI + frontend types regenerated.
- Admin → Settings: second phone; map card (paste a Google Maps link or coordinates → pin; short share links
  become the listing link with a how-to; lat/lng/zoom; live preview); social card with inline link checks.
- Site: contact page "Follow us" + second phone (call buttons name their numbers when there are two); map uses the
  saved pin + zoom (Ilam town at zoom 13 until both coordinates exist) and opens the hotel's own listing; footer now
  reads settings (was hard-coded [[TODO]] text) with tappable phones/email + social links. JSON-LD: `sameAs`, `hasMap`.
  Map stays click-to-load (privacy + Lighthouse).
- Tests: backend 276 ✅ (+3: legacy row, map link, social host checks). Frontend 178 ✅ (+15: pin parsing, map links,
  social filter, sameAs/hasMap, admin paste + social form). Lint/typecheck green both. **Frontend `next build` not
  re-run**: two orphaned `next build` processes (PIDs 20152, 29732) from a memory-killed run hold `.next`.
- STAFF_GUIDE: how to set the pin, listing link and social links; role table fixed (managers can edit settings).
- Found: 8 files from the last Phase 8 commits failed `pnpm format:check`, which CI runs but local `pnpm check` doesn't →
  Prettier applied (wrapping/commas only). Both apps pass `format:check` now.

---
### 2026-12-04 — Liquid glass (iOS-style) for every glass surface (branch feature/phase-8-qa)
- One change in `@utility glass` + tokens → applies to booking bar, sticky book bar, page-header panels, media/experience
  captions, glass buttons/icon buttons/badges, weather chip. Adds: saturate 180 % vibrancy (blur 18 → 16px, cheaper),
  faint top sheen, masked 1px specular rim (`::before`, only where CSS masks exist), inner light (`::after`) that
  brightens on press. `--shadow-glass` is now drop-shadow only, so `shadow-none` keeps the edge light.
- Scrolled header: iOS-bar frost (`bg-mist/85`, blur-lg, saturate 1.8) — not full glass (it sits over content).
- Not done on purpose: SVG displacement refraction (Chromium-only, heavy on low-end phones).
- Checked: rendered the real CSS over site photos (headless Edge) — rim, vibrancy, tones look right; sheen lowered
  to 7 % to protect white-text contrast on tea glass. Fallbacks: no backdrop-filter, no masks, reduced transparency,
  forced colours. DESIGN_SYSTEM §4 updated.
- To confirm on staging: Lighthouse mobile + axe contrast on pages with glass.

---
### 2026-12-04 — Health check, README/onboarding, PlantUML diagrams, .gitignore (branch feature/phase-8-qa)
- Zero-error gate in both apps. Backend green (273 + 2 Redis skipped locally). Frontend: **1 flaky unit test** —
  `layout-motion.test.tsx` "opens the mobile menu sheet" failed whenever the machine was busy: the sheet's cold
  dynamic import (Vitest transforming Radix Dialog) outlasted `findByRole`'s 1 s wait. Fix: warm the chunk in
  `beforeAll`, as the real button does on hover/focus. Stress: 4 parallel runs × 42 tests green. App code unchanged.
- Noted, not changed: a `pg` "client.query() while already executing" deprecation warning comes from the
  `embedded-postgres` package's `createDatabase()` in the test setup (test-only third-party code).
- Docs: README now has architecture diagram, quick start (no-Docker path), daily workflow, Claude Code workflow,
  repo layout, troubleshooting. New `docs/diagrams/` (5 PlantUML sources + SVGs: system, booking sequence, booking
  states, dev/release workflow, backend layers) + render guide. `.claude/README.md` explains skills/commands.
  backend/README module list brought up to date (bookings, payments, admin modules exist).
- `.gitignore`: Claude Code personal files (`.claude/settings.local.json`, `CLAUDE.local.md`, worktrees) were only
  ignored by one developer's global git config — now in the repo. Added tsbuildinfo, eslintcache, lighthouseci,
  `.pgdata`, DB dumps, key files, editor/OS files. Verified no tracked file became ignored.
  `.vscode/extensions.json` recommends ESLint, Prettier, Tailwind, Prisma, Playwright, Vitest, PlantUML, Claude Code.
- Next: unchanged (browser checks, see Next action).

---
### 2026-12-03 — Phase 8: hydration bug #3 fixed (branch feature/phase-8-qa)
- **Bug #3 (P2) fixed (49bb10c).** Under load, React threw away the server HTML and re-rendered whole public pages
  (error 418). Root cause, found with a patched debug build that logged the failing fiber: a route segment reaches the
  browser as a lazy RSC reference. When hydration starts before its data arrives, `<main>{children}</main>` suspends
  on `<main>` itself. React's *replay* of a host element during hydration claims the DOM node a second time → mismatch.
  This is a bug in the React build Next 15.5 ships (`19.2.0-canary-0bdb9206`).
- Fix: `SegmentSlot` (client component, renders no DOM) between host elements and `{children}`: site `<main>`,
  `PageTransition` `<div>`, admin `<main>`. Server HTML unchanged. `<Suspense>` was tried and rejected: it outlined
  every page into a hidden div + swap script (the Phase 7 LCP regression).
- Tests: `tests/unit/segment-slot.test.tsx` reproduces the failure with Next's vendored React (+ guard on the 3 call
  sites). e2e `pages.spec.ts` at 10 workers ×3: 3–10 failures in every run before → 123/123 in both runs after; two more
  runs on a busy laptop showed only timeouts, no 418. Frontend `pnpm check` green (152 unit tests). Backend not touched.
- Note for upgrades: when Next ships a React where the "bare lazy under `<main>`" test stops failing, the workaround can
  stay (harmless). Re-run the 10-worker stress check on staging.
- Next: the remaining local §3 work (see Next action).

---
### 2026-12-03 — Phase 8: QA hardening, local part (branch feature/phase-8-qa)
- Done: Phase 7 branch got the no-Docker e2e stack (`pnpm e2e:stack` + `pnpm e2e:local`, 2 workers) and the 15-minute
  token-expiry test (472482f). Phase 8: docs/QA_REPORT.md maps every CICD_TESTING §3 scenario to its test — most were
  already covered; gaps listed there.
- Bugs found:
  1. **P2, fixed (e30a3b2):** Redis down → every enquiry/dining/newsletter/booking-email request hung > 30 s after saving
     (BullMQ add() waits for its connection forever). Mail producer now fails fast and sends directly. Test reproduced it first.
  2. **P3, fixed (c515061):** no global or admin error screen → `app/global-error.tsx` (EN/NE, works without CSS/intl) +
     `admin/(app)/error.tsx`.
  3. **P2, open:** hydration error #418 on /rooms, /private-dining-events, /ne/rooms, /ne/dining — production build only,
     intermittent, not reproducible in dev (even 6× CPU). Probably predates Phase 8 (Playwright wasn't run after Phase 7).
- Tests: backend 262 ✅ (+3 Redis-down, +1 token expiry; 2 Redis skipped locally — CI runs them). Frontend 146 unit ✅
  (+4), build ✅. Playwright (fresh local stack): 47/64 at 10 workers; the 10 timeouts were overload — 19/19 at 2 workers;
  4 failures = bug 3.
- Windows note: stopping a background task leaves its node child running (ports 3000/4000/4010, `.next` locks); the user
  has to end it in Task Manager.
- Next: bug 3, then the remaining local §3 work (see Next action).

---
### 2026-12-01 — Phase 7: forms + Nepali CLS (branch feature/phase-7-seo)
- /dining and /private-dining-events forms load near the viewport (space reserved at the measured height, exact at
  360/768/1024/1440, CLS 0). First-load JS ~250 KB → 139 KB. Lighthouse mobile (HTTP/2, 3 runs): dining 94/98/99,
  private dining & events 95/95/95 (was 86–95 / 90–93).
- Found and fixed: **Nepali pages had CLS up to 0.093** (budget 0.05) from the Mukta font swapping in late (blocking
  fonts made it 0). Mukta is now `display: "optional"` → CLS 0 on every /ne page tested at 360 and 1440.
  Trade-off: on a slow first visit, Nepali text may show in the phone's system Devanagari font for that page.
- Gates: frontend `pnpm check` green (142 unit tests), backend `pnpm check` green (258 + 2 Redis skipped).
- Phase 7 exit — still open, needs staging: Lighthouse ≥ 95 on every template under CI (incl. room/experience
  detail pages, which need the API), Rich Results test (needs a public URL), clean sitemap with real data.

---
### 2026-12-01 — Phase 7: mobile performance pass (branch feature/phase-7-seo)
(Earlier entries carry dates 12-02 and 12-03; they were written before this one despite the dates.)
- Root causes found (measured, not guessed):
  1. **`loading.tsx` on every public page shipped the skeleton inside the static ISR HTML.** The real content sat in a
     hidden div until an inline script swapped it in → LCP gated on that, plus an intermittent 72 px shift (CLS 0.087).
     Removed all 14 (and the unused PageSkeleton). Guard test added. This replaces the Phase 4 "loading.tsx everywhere" rule.
  2. Shared layout pulled Motion's full engine (header icons were `m.*`), Lenis, Radix Dialog (mobile menu) and Sonner
     into every page's first load.
  3. GSAP (~20 KB gz) downloaded and ran on phones for desktop-only scenes, during hydration.
- Changes: header icons + sticky bar + page crossfade → CSS; LazyMotion features async after idle or first interaction;
  Lenis created after load + idle (never with reduced motion; dialogs read it from the ticker store); mobile menu sheet
  loads on hover/focus/touch (focus returns to the button); toaster after idle or first interaction; `GsapSection media`
  so phones never fetch desktop scenes; home hero intro is CSS; GSAP waits for load + idle; sticky-bar `/book` link
  not viewport-prefetched. Motion skill + SEO_GEO_AEO §6c updated with the rules.
- Lighthouse mobile performance, local (no API → list pages show fallbacks; this laptop's results swing ±5–10):
  - Before, HTTP/1.1: home 97 · magic 90 · rooms 91 · experiences 83 · FAQ 88 · about 100.
  - After, HTTP/2 via a local TLS proxy (≈ staging Nginx), 14 templates: text pages 97–100. Rooms, experiences and
    tea lounge 98–99; magic 94–97; home 93–98; dining 86–95; private dining & events 90–93.
  - After, the real CI config (`PORT=3100 pnpm lhci`, HTTP/1.1, median of 3): home 97, rooms 99, a11y and best practices 100.
    It stops at /rooms/garden-room locally (404 without the API) — CI has the API.
  - Local HTTP/1.1 penalises photo pages: Lighthouse simulates 6 connections and the LCP image queues behind the JS.
    Staging is the real gate.
- Still below 95 sometimes: /dining and /private-dining-events (~250 KB first load: RHF + Zod + Radix Select forms).
  Options in SEO §6c — needs a design decision.
- Local tip: run `pnpm lhci` with `PORT=3100` (CI sets it; without it the server listens on :3000 and every run fails).
- Tests: frontend 141 unit (+8: ticker late-Lenis, focus return, inert book bar, GSAP media gate, idle helpers, guard).
  `pnpm check` green. Playwright **not run** — no Docker/API on this machine; run it before merging.
- Next: staging Lighthouse once the server exists; decide the form approach for the two dining pages.

---
### 2026-12-03 — Phase 7: SEO · GEO · AEO · i18n · performance (branch feature/phase-7-seo)
- Done: sitemap.xml (lastmod from new GET /v1/sitemap; Nepali URLs only once reviewed), robots.txt (private paths
  blocked, AI crawlers explicitly allowed, closed outside production), Twitter cards, dynamic OG images (default + room,
  experience, post), favicon + Apple icon, JSON-LD for Hotel (every page: price range, rooms, real rating), Organization,
  WebSite, HotelRoom + Offer, Restaurant, BBQ Event, Review, TouristAttraction, Article, FAQPage, BreadcrumbList
  (emitted by PageHeader — once per page), /llms.txt + /llms-full.txt from live data, FAQ hub (34 questions EN/NE; 19
  answered, 15 wait for owner facts and stay hidden until answered), 4 cornerstone guides as drafts, related-links blocks,
  metadata always in <head>, factual meta-description fallbacks, LCP images fetchpriority=high, Lighthouse CI on every
  template (CI job, production-mode build) + staging config, docs/NEPALI_REVIEW.md (676 strings, regenerated by script).
- Bugs found and fixed: **cached responses with dates returned 500 from the second request on in production** (Redis
  JSON turned Dates into strings; memory cache now serialises the same way); placeholder FAQ answers were shown to
  guests; [[TODO]] leaked into meta descriptions, JSON-LD and llms.txt; metadata streamed into <body> (invisible to
  link-preview bots); /rooms skipped a heading level; admin chart/calendar used non-existent colour variables; no favicon.
- Lighthouse (local, mobile, production-mode; this laptop was at ~70 % CPU so performance swings ±10):
  accessibility 100 · best practices 100 · SEO 100 on every template (room detail fixed after the last run) ·
  performance 94–100 on text pages, ~65–90 on photo-led pages (TBT 350–700 ms from hydrating the layout + Motion).
  **Exit item "Lighthouse ≥ 95 ×4" is NOT met for performance.** CI enforces ≥ 95 for a11y / best practices / SEO and
  ≥ 90 for performance (warns below 95). Next step: a performance pass — lighter client layout (header/sticky bar/
  providers), Motion only where used, defer Lenis, then measure on staging.
- Tests: backend 258 + 2 Redis (CI) · coverage 92.9 % lines / 75.8 % branches · frontend 131 unit · Playwright 128/128.
- Next: performance pass (above), then Phase 8 — QA hardening on staging.

---
### 2026-12-02 — Phase 6: admin dashboard (branch feature/phase-6-admin)
- Backend: permissions for bookings/refunds/rates/offers/guests/reports; admin bookings (list, search, CSV with
  formula-injection guard, detail + history, check-in/out, no-show, cancel with policy or manager-chosen refund,
  resolve NEEDS_ATTENTION, offline payments, refunds sent), walk-in/phone bookings on the same anti-double-booking
  claim, room calendar, rates grid + bulk edit + rate plans, experience sessions, promo codes, gift vouchers, guests,
  dashboard (money for managers only), reports (occupancy, ADR, RevPAR, sources). Migration: Booking.staffNotes.
- Frontend /admin: login + 2FA, role-filtered shell, idle sign-out, every area from the phase prompt, Tiptap journal,
  signed Cloudinary uploads, Recharts reports. Staff guide: docs/STAFF_GUIDE.md.
- Bugs fixed: PATCH re-applied defaults (FAQ/room/rate edits reset other fields) — patchOf + regression tests;
  nullable price schema rendered never-null; bookings stamped with DB clock instead of app clock; post-login redirect
  allowed `..`; unlabelled EN/NE textareas and focusable hidden chart (found by axe).
- Tests: backend 253 (+2 Redis in CI), coverage 92.9 % lines / 75.7 % branches (just above the gate — add tests);
  frontend 122 unit; Playwright 122/122 desktop + mobile incl. admin per role with API 403 checks.
- Next: Phase 7 — SEO · GEO · AEO · i18n · performance.

---
### 2026-12-01 — Phase 5: booking engine + payments (branch feature/phase-5-booking)
- Decisions (owner, 2026-12-01): guests pay the **full amount** online; **card gateway decided later** — Khalti + eSewa
  built for real, cards behind the same interface against a mock gateway.
- Backend:
  - Pricing as pure functions (`modules/rates/pricing.ts`): nightly override ?? base × rooms → promo → add-ons → service
    charge → VAT → voucher; integer paisa, half-even per line; line items returned to the UI.
  - `GET /availability` (never cached), `POST /bookings/hold` (Idempotency-Key; one transaction; RoomNight claimed with
    ON CONFLICT DO NOTHING on the unique (roomId, date); expired holds cleared inline), experience places by atomic
    conditional UPDATE, promo validation, `checkout` (Idempotency-Key; restarts the hold; 100 % promo confirms free),
    gateway returns verified server-to-server (Khalti lookup, eSewa signature + status API, card session) with amount check,
    idempotent confirmation (re-claims nights/places after a late payment, else NEEDS_ATTENTION + staff alert; duplicate
    payment alert), `recheck` for pending payments, magic-link view (HMAC token), cancellation per plan in Nepal time with
    refunds recorded for staff, `expire-holds` every minute (BullMQ job scheduler / interval without Redis).
  - Emails: booking confirmed / cancelled (EN/NE) + staff alerts (new, cancelled, duplicate payment, needs attention).
  - Migrations: hold columns on Booking (expand only); `guestId` optional until checkout. ARCHITECTURE §5 updated.
  - Mock payment gateway (`pnpm mock:gateway`) with real Khalti/eSewa request shapes and signatures — tests + CI only.
  - Seed: opt-in demo experience sessions (`SEED_DEMO_SLOTS`, refused in production — real times come from staff).
- Frontend: `/book` flow in the URL (search → room & rate → experiences → details & pay; back/refresh safe), Zustand cart in
  sessionStorage (idempotency keys per selection / payment attempt, guest draft), visible hold countdown, server price
  lines, Khalti/eSewa/card hand-off (redirect or signed form POST), confirmation with polling, add-to-calendar (.ics), WhatsApp
  share without the private link, manage booking + cancel dialog, experience booking on each experience page.
  Booking strings are page-scoped (not shipped on other pages); TanStack Query only on booking pages.
- Bugs found and fixed: the "mock card with live payments" env guard only ran in production; the client-namespace guard
  test had a broken regex (silently checked nothing); identical "Add" buttons were ambiguous for screen readers (now
  named per experience); experience price showed pre-tax as the amount to pay (now per person + "VAT added at checkout").
- Tests: backend 230 passed + 2 Redis (CI) · coverage 93.5 % lines / 78.0 % branches · 48 booking integration tests incl.
  races (20 → 1, 10 → 3, 5 parties → 2), forged/tampered returns, amount mismatch, outage, late payments, duplicate
  payment, Nepal-time deadlines · frontend 99 unit · Playwright 112/112 (desktop + mobile) incl. 6 booking flows with axe.
  New CI job `e2e` runs everything against the seeded API + mock gateway.
- Not done (needs the owner): live Khalti/eSewa merchant keys, card gateway choice, refunds through the gateway API (staff
  action in admin, Phase 6), gift-voucher purchase (pricing supports vouchers; purchase flow later).
- Next: Phase 6 — admin dashboard.

---
### 2026-12-01 — Phase 4: public website pages (branch feature/phase-4-public-site)
- Done:
  - All ARCHITECTURE §2 public pages, EN + NE, on the typed API client with ISR (5 min + tag revalidation; tags match the
    backend's cache-bust tags). API down → calm fallback with WhatsApp, never a crash. `release.sh` refreshes every ISR tag
    after a successful deploy.
  - Home: hero with GSAP fog + glass booking bar (headline never animated: it is the LCP), collections slider, pinned
    Magic of Ilam story (≥ 1024px), things to do, dining, reviews, FAQ, journal teaser, newsletter (double opt-in).
  - Rooms list + comparison table, room detail with Motion `layoutId` gallery, tea lounge, dining (table request form checked
    against meal hours by the API), private dining & events (enquiry form), experiences list + detail, Magic of Ilam, FAQ,
    about, contact (map, WhatsApp, Viber, call, email), getting here, journal list + article, privacy / terms / cancellation,
    newsletter confirm, 404 + error page. book / my-booking / offers / gift vouchers stay noindex placeholders for Phase 5.
  - Every page: answer-first intro, `pageMetadata` (canonical + en/ne alternates; NE noindex until reviewed —
    `NEXT_PUBLIC_NE_INDEXABLE`), JSON-LD helpers that skip [[TODO]] facts and never invent ratings, `error.tsx`, and
    `loading.tsx` on list/content pages (not above `[slug]` pages: that turned `notFound()` into a soft 404 with status 200).
  - Messages: 467 keys EN = NE (unit-tested parity, no "testing"/"fax"); Nepali drafts flagged `_review`.
  - Backend: `FORM_RATE_LIMIT_PER_HOUR` (default 10, unchanged behaviour) so E2E can raise it; post `cover` is now
    correctly nullable in OpenAPI; seed signature lines have Nepali values.
- Bugs found and fixed:
  - Whole page invisible until JS: the page-transition wrapper rendered `opacity:0` in server HTML → now only animates on
    client navigations (home LCP 5.1 s → 1.1 s in Lighthouse; works without JS again).
  - Pages under `loading.tsx` were client-rendered instead of hydrated (duplicate form for a moment → flaky E2E): ReactLenis
    set context above the streaming boundary → it is now a childless sibling (root store).
  - Every page downloaded the home page's JS (forms, Zod, GSAP): `CurrencyProvider` shared a file with page components, so
    Next listed the home chunk set for the layout → own module. /faq JS ≈ 282 → 227 KB gz.
  - Calendar (react-day-picker + BS converter) now loads on first open; client forms use `zod/mini`; only the 11 message
    namespaces client components use are sent to the browser (guard test).
  - Hydration mismatch on NE pages from `Intl` ne-NP differences (Node vs Chrome) → deterministic NPR formatting (lakh
    grouping, Devanagari digits). DYNAMIC_SERVER_USAGE on NE pages (missing `setRequestLocale`). 1px overflow at 360px.
    Magic story contrast. axe scrollable-region on mobile tables (`ScrollRegion`). Functions passed to client components.
- Tests: frontend 90 unit · Playwright 100/100 (desktop + Pixel 7: every page EN + NE, one h1, no console errors, axe 0
  serious/critical, 404s, forms against the seeded API) · backend 120 passed + 2 Redis (CI) · both `pnpm check` green.
- Lighthouse (local, mobile simulation, production build; this laptop is noisy ±15): perf 87–100 on home, rooms, room,
  dining, FAQ, contact, /ne; /experiences 87–88 and /ne/experiences 79 still under 90. A11y 98–100, best practices 96–100,
  CLS ≤ 0.09. SEO 58–61 locally only because non-production is deliberately noindex. **Exit item "Lighthouse ≥ 90" is not
  proven yet** → re-measure with `pnpm lhci` on staging (stable machine); Phase 7 targets ≥ 95.
- Not done (blocked): merge to develop + staging / Vercel preview check (domain, VPS, Vercel answers pending).
- Next: Phase 5 — booking engine + payments.

---
### 2026-11-30 — Phase 3: backend foundation (branch feature/phase-3-backend)
- Done:
  - Full Prisma schema (26 tables incl. booking/payment tables for Phase 5), second migration on top of Phase 1's (history kept).
  - `route()` helper: path + Zod validation + auth/RBAC/CSRF + response-schema parsing + OpenAPI registration in one place.
  - Auth: argon2id, 15-min access JWT + single-use rotating refresh token (reuse revokes the family), CSRF double submit,
    5 failed logins/15 min, optional TOTP (encrypted at rest), password change signs out other devices.
  - Modules: auth, users (+ last-owner guard, instant sign-out on disable/role change), audit log, settings (typed groups with
    defaults: 13% VAT, 10% service), rooms (+ rooms, photos), experiences, FAQ, content blocks, journal posts (drafts/scheduled,
    cursor pagination), reviews (+ summary), event enquiries, dining requests (checked against meal hours / BBQ nights in Nepal
    time), newsletter (double opt-in, no enumeration), media (signed Cloudinary uploads, in-use photos can't be deleted).
  - Mail: React templates (EN/NE, HTML + text, escaping tested), SMTP mailer, BullMQ queue + worker; inline when no Redis.
  - OpenAPI 3.1 at /v1/docs (53 paths); `pnpm openapi` → backend/openapi.json + typed frontend client (openapi-fetch); CI drift check.
  - Seed: owner from env, 3 room types / 9 rooms, the 8 experiences from the brief, 5 FAQs incl. the two the client asked for,
    signature lines; unconfirmed facts are [[TODO]] and prices/sizes are placeholders. Idempotent.
  - Local DB without Docker: `pnpm db:local` (embedded PostgreSQL 16, UTF-8, port 5433); tests start their own.
- Bugs found and fixed: **Postgres initialised as WIN1252 couldn't store Nepali** (now UTF-8 everywhere + test + runbook);
  login rejected emails with trailing spaces/capitals; access tokens verified with a different clock than they were signed with;
  OpenAPI generation crashed on recursive `z.json()`; readiness reported Redis "ok" when it wasn't configured (now "skipped");
  `@react-email/components` was taken down from npm → plain JSX templates rendered by @react-email/render.
- Tests: backend 120 passed + 2 Redis tests (run in CI with the Redis service, skipped locally) · coverage 93.5 % lines /
  91.8 % statements / 93.1 % functions / 76.6 % branches (gate 85/85/85/75) · security tests generated from OpenAPI (every staff
  endpoint 401 anonymous, every staff mutation 403 without CSRF, role matrix) · frontend 75 unit tests · both `pnpm check` green.
  Production build booted on the seeded DB: health, readiness, Nepali content, login cookies, form validation all verified.
- Not done here (by plan): bookings, availability, pricing, payments (Phase 5); admin UI (Phase 6). Redis paths verified only in CI.
- Next: Phase 4 — public website pages on the typed client.

---
### 2026-11-30 — Phase 2: design system + motion system (branch feature/phase-2-design-system)
- Done:
  - Tokens (`src/styles/tokens.css`, Tailwind v4 `@theme`): colour, type scale, hierarchical radius, easing, shadows, glass tones;
    fonts via next/font (Gloock, Figtree, Mukta not preloaded). Design plan + Stitch conflicts: DESIGN_SYSTEM §10.
  - Components (themed Radix/shadcn approach, no default look): Button, IconButton, TextLink, Input, Field, Select, DateRangePicker
    (AD + Nepali BS toggle), GuestStepper, Chip/Tag, Badge, Accordion, Tabs, Dialog, Sheet, Tooltip, Toast, Skeleton, GlassPanel,
    MediaCard, CollectionSlider (Embla), RoomCard, ExperienceCard, PriceTag + currency switch, RatingStars, ReviewCard, SectionIntro,
    Breadcrumbs, MapEmbed (click-to-load), WeatherChip (live Open-Meteo, Zod-validated), Gallery + lazy lightbox; admin StatCard, FormLayout.
  - Motion: SiteProviders (MotionConfig + LazyMotion strict + Lenis), one-RAF Lenis↔gsap.ticker handoff, usePrefersReducedMotion (+ preview
    override), MistReveal, Drift, NumberRoll, PageTransition, GsapSection (lazy GSAP + context cleanup), Lottie wrapper (lazy).
  - Icons: <Icon>, amenity map (18), 7 hover-animated icons. Layout: Header (transparent → solid), MobileNav (sheet, Lenis stops),
    LanguageSwitch, StickyBookBar (mobile), Footer. /styleguide (noindex, 404 on production) with all states + reduced-motion toggle.
  - Lib: money formatting (paisa → "NPR 12,500" / "रु १,२५,०००"), BS conversion, weather. `scripts/check-tokens.mjs` in `pnpm lint`.
- Bugs found and fixed: invisible dark-button labels (tailwind-merge vs custom tokens); page/section remount after hydration under
  reduced motion; reveal content hidden for reduced-motion users; white header on a hero-less home (axe); date-picker day cells remounting
  (focus loss); carousel keyboard pattern replaced with WAI buttons + focus-follows-Tab.
- Tests: unit 71 ✅ (10 files: money, BS dates, weather, cn, controls, composites, header/menu/book bar, reduced motion, RAF handoff,
  middleware, env, auth). Playwright 24 ✅ on desktop + mobile Chrome (axe 0 serious/critical on /, /rooms, /styleguide, /ne/styleguide;
  skip link + focus ring; dialog focus trap; reduced motion; no overflow at 360). `pnpm check` green.
- Performance: home first-load JS 121 KB vs 103 KB shared (motion + Lenis + chrome ≈ 18 KB gz, budget 45); GSAP in no initial bundle.
  4× CPU scroll: home 0 long tasks, CLS 0; /styleguide one 63 ms task when the GSAP chunk loads (one-off parse, not scroll jank), CLS 0.
- Screens checked at 360 / 768 / 1440. Motion recording: docs/media/phase-2-styleguide-motion.webm (git-ignored; attach to the PR).
- Deferred to Phase 6 (need real data): admin DataTable, rooms×dates calendar grid, ImageUploader, RichTextEditor. dotLottie files
  (tea steam, success) arrive with the illustrations in Phase 4/5. Shared-element gallery → lightbox (layoutId) revisit in Phase 4.
- Next: merge after Phase 1 staging is live → `/phase-review` → Phase 3.
- Blockers: none for code; deploy blockers as above.

---
### 2026-11-30 — Phase 1: scaffolding, tooling, CI (steps 1–4)
- Done:
  - **backend/**: Express 5 + TS strict, Zod env (refuses to boot when invalid), pino (+ request ids, secret redaction),
    helmet, CORS allowlist, compression, 100 kb body limit, rate limit (in-memory per instance → Redis store in Phase 3),
    error contract `{error:{code,message,requestId}}`, `/v1/healthz` `{status,version}` (SHA baked by tsup) and
    `/v1/readyz` (DB + Redis, 2 s timeout each, 503 on failure). Prisma 7 (User only) + first migration, `pg` adapter,
    worker stub, graceful shutdown for PM2 reloads, docker-compose (postgres 16, redis 7, mailpit).
  - **frontend/**: Next 15.5 standalone, React 19, TS strict, Tailwind v4, shadcn config, next-intl en/ne (`/` = en, `/ne`),
    Zod env, middleware (basic auth for preview, `X-Robots-Tag: noindex` on preview/staging and `/admin`), preview banner,
    noindex meta + `robots.txt` disallow outside production, `/v1` rewrite only when `API_PROXY_TARGET` set, Redis
    `cacheHandler` on Hostinger builds (falls back to memory), `/api/revalidate` (secret + Zod), 22 public + 16 admin
    placeholder pages per ARCHITECTURE §2, localised 404. Motion/GSAP/Lenis/Lucide/Embla/dotLottie/TanStack Query/RHF/Zustand installed, not wired.
  - **CI/infra**: workflows pinned to pnpm 9.15.9 + `.nvmrc`; CI adds format check, Prisma 7 drift check, backend integration
    tests on real Postgres/Redis, Playwright @smoke on the standalone build; staging workflow verifies the deployed SHA through
    Nginx and runs Lighthouse with basic auth (reports kept as artifacts, not public); production smoke fails if prod sends
    noindex. release.sh made non-interactive; Dependabot ignores deliberate pins; PR template with Definition of Done.
- Bugs found and fixed before they reached a server:
  - Standalone Next 15 + next-intl: English pages 500'd / looped behind a proxy (middleware URL `localhost` ≠ router origin
    `127.0.0.1` → rewrite proxied as external; redirects leaked `localhost`). Fix: `skipMiddlewareUrlNormalize: true`.
  - Redis cache handler hung page renders when Redis was down (node-redis retries forever) → bounded 3 s connect + offline queue off.
  - `prisma generate` (postinstall) crashed in CI build jobs without `DATABASE_URL` → config reads `process.env` directly.
  - Windows standalone build EPERM on pnpm symlinks → frontend `node-linker=hoisted`.
- Tests: backend 15 unit/route tests ✅ + 2 integration (run in CI with real DB); frontend 15 unit ✅ (env, basic auth,
  middleware) + Playwright @smoke 8/8 ✅ (desktop + mobile Chrome, standalone server). `pnpm check` green in both folders.
  Production-only install of the backend release boots and reports the baked SHA.
- Not verified locally: Docker isn't installed, so migrations haven't run against a live Postgres yet (CI runs them).
- Next: Phase 1 step 5 (VPS staging setup, DNS, GitHub environments/secrets, Vercel) → step 6 (first deploy) → `/phase-review`.
- Blockers: see above.

---
### 2026-11-30 — Phase 0 revision: hosting, stack review, motion
- Hosting: **Hostinger VPS = production full stack** (Next.js standalone + Express + Postgres + Redis, Nginx + PM2), plus a
  staging copy on the same VPS. **Vercel = client preview of `develop` only**, proxying to the staging API.
- Database: reviewed MongoDB/Mongoose vs PostgreSQL/Prisma → **kept PostgreSQL + Prisma** (ACID + unique night lock for bookings,
  relational data, SQL reports).
- Motion & icons: Motion (LazyMotion), GSAP ScrollTrigger (2–3 scroll stories), Lenis, dotLottie, Lucide + lucide-animated, Embla.
- Added: `infra/` (nginx, PM2, release/rollback/backup scripts), staging/production workflows, `yolmo-motion-icons` skill.

### 2026-11-30 — Phase 0 complete
- Kit created: CLAUDE.md, README, docs/*, skills, commands, CI workflows, Stitch prompts.
- Decisions: Next.js frontend on Vercel; Express + Prisma + Postgres backend on Hostinger VPS;
  Khalti + eSewa + card gateway; EN/NE i18n; glassmorphism used only over imagery.

<!-- Entry template
### YYYY-MM-DD — Phase N: <task>
- Done:
- Tests: (counts / coverage)
- Next:
- Blockers:
-->
---
### 2026-12-03 — Phase 8: injection sweep (branch feature/phase-8-qa)
- New `backend/tests/integration/injection.test.ts`: 10 hostile strings in every field of every public endpoint
  (13 mutations, listed from the OpenAPI doc so a new endpoint fails until covered) and every public GET path/query
  parameter; booking hold + checkout included. Expect: never a 5xx, HTML/SQL stored verbatim, emails escaped.
- Found and fixed (dd8f75c): **#4 P3** a NUL character → 500 on enquiries, dining, newsletter tokens, review cursor
  (PostgreSQL rejects it) → one boundary middleware returns 400. **#5 P3** CR/LF in a guest name reached the staff
  email subject → subjects collapse control characters.
- Checked, no change needed: JSON-LD escapes `<`; journal rich text has no raw HTML and allow-lists links — now locked
  by `frontend/tests/unit/rich-text.test.tsx` (c1b0a06); React escapes guest text in admin.
- Gates: backend `pnpm check` green (273 + 2 Redis in CI), frontend green (163 unit).
- Next: browser checks (see Next action).


