# Phase prompts — paste one into Claude Code (or run `/next-phase`)

Every prompt follows the same shape: **read → plan → build → verify → log**.
Claude must show a short plan and wait for "go" only if the plan changes money, bookings, schema
or brand decisions; otherwise proceed. After each phase run `/phase-review`.

---
## Phase 1 — Scaffolding, tooling, CI, staging + client preview
**Skills:** yolmo-phase-workflow, yolmo-architecture, yolmo-deployment
```text
Phase 1 of Yolmo Hotel. Act as a senior full-stack developer. Read CLAUDE.md (esp. §2 Environments and §4 Stack),
README.md, docs/ARCHITECTURE.md §1–3, docs/DEPLOYMENT.md, docs/CICD_TESTING.md, docs/PROGRESS.md.
Load skills: yolmo-phase-workflow, yolmo-architecture, yolmo-deployment.

Build:
1. frontend/: Next.js 15 App Router, React 19, TypeScript strict, Tailwind v4, shadcn/ui init (themed later), ESLint
   (next + typescript-eslint strict + jsx-a11y), Prettier, Vitest + Testing Library, Playwright (with @smoke tag convention),
   next-intl [locale]=en|ne, `output: 'standalone'`, env schema (Zod) incl. NEXT_PUBLIC_ENV, API_INTERNAL_URL, API_PROXY_TARGET,
   PREVIEW_BASIC_AUTH, REDIS_URL. Middleware: basic auth + X-Robots-Tag noindex + preview banner when env is preview/staging.
   Rewrite /v1/* → API_PROXY_TARGET only when set. Redis cacheHandler only when REDIS_URL set. Install (not wire yet):
   motion, gsap, @gsap/react, lenis, lucide-react, embla-carousel-react, @lottiefiles/dotlottie-react, @tanstack/react-query,
   react-hook-form, zod, zustand. src/ structure as ARCHITECTURE §2 (pages with TODO headings).
2. backend/: Express 5 + TypeScript strict, tsx watch, tsup build (src/server.ts + src/worker.ts, RELEASE_SHA embedded),
   Zod env loader, pino, helmet, rate limit, error contract, /v1/healthz {status, version} and /v1/readyz (DB + Redis),
   Prisma init (User only), Vitest + Supertest, docker-compose (postgres:16, redis:7, mailpit). Prisma must be a dependency
   (not dev) so `migrate deploy` runs on the server.
3. Both: `pnpm check`, cross-platform scripts (Windows PowerShell safe), .env.example, .nvmrc (22), README per folder.
4. Wire the kit's .github/workflows and infra/ to real script names; Dependabot; PR template with Definition of Done.
5. Give me, step by step, the commands I must run myself: Hostinger VPS setup for STAGING (DEPLOYMENT §B, staging parts),
   DNS records, GitHub environments/secrets/vars, and the Vercel project (DEPLOYMENT §E). Wait for me to confirm each block.
6. First merge to develop → staging live at staging.yolmohotel.com and the Vercel preview URL showing the placeholder home.
Verify: `pnpm check` green both folders, CI green, staging deploy + smoke test green, preview loads with noindex header.
Log in docs/PROGRESS.md, mark Phase 1 ✅ in README, print "Next: Phase 2".
```
**Exit:** both apps run locally; CI green; staging + Vercel preview live from `develop`.

---
## Phase 2 — Design system + motion system from Stitch
**Skills:** yolmo-design-system, yolmo-motion-icons, yolmo-stitch-to-code, yolmo-content-voice
```text
Phase 2. Read docs/DESIGN_SYSTEM.md fully, every screen in stitch/exports/ (images + HTML), and stitch/STITCH_PROMPTS.md.
Load skills: yolmo-design-system, yolmo-motion-icons, yolmo-stitch-to-code, yolmo-content-voice.

1. Write a 10-line design plan (palette, type, layout, signature moment, motion language). Compare with Stitch + DESIGN_SYSTEM;
   list conflicts and resolve (DESIGN_SYSTEM wins unless Stitch is clearly better — say why).
2. tokens.css (colour, radius, spacing, easing, durations) + Tailwind v4 @theme. Fonts via next/font (Gloock, Figtree, Mukta).
3. Theme shadcn/ui with our tokens so nothing looks like default shadcn. Build every component in DESIGN_SYSTEM §7 with tests.
4. Motion system: SiteProviders (MotionConfig + LazyMotion strict + Lenis synced to GSAP ticker), usePrefersReducedMotion,
   motion primitives (MistReveal, Drift, NumberRoll, PageTransition), GSAP section wrapper (dynamic import + useGSAP cleanup),
   dotLottie wrapper (lazy). Icon system: <Icon> wrapper, amenity map, 6–8 copied lucide-animated icons for nav/CTA/share/success.
5. Header (transparent over hero → solid on scroll), MobileNav (sheet, Lenis stops while open), Footer, StickyBookBar (mobile).
6. /styleguide (noindex): tokens, components in all states, over a photo, motion demos with a reduced-motion toggle.
Verify 360/768/1440, axe 0 serious, 4× CPU slowdown smooth, motion bundle ≤ 45 KB gz on home, `pnpm check` green.
Short screen recording of /styleguide motion for the PR. Merge to develop so the client sees it on the preview. Update logs.
```
**Exit:** tokens, components, motion primitives and icons on /styleguide; no raw hex outside tokens (grep check).

---
## Phase 3 — Backend foundation
**Skills:** yolmo-architecture, yolmo-booking-engine (data parts), yolmo-testing-qa
```text
Phase 3. Read docs/ARCHITECTURE.md §3–7. Load skills: yolmo-architecture, yolmo-booking-engine, yolmo-testing-qa.

1. Implement the full Prisma schema from ARCHITECTURE §4 (refine types, add indexes, onDelete rules). Create migration.
2. Seed script with realistic Ilam data from docs/OPEN_QUESTIONS.md answers (or clearly-marked placeholders): room types, rooms,
   rate plans, the 8 experiences from the client list, FAQs incl. "What makes Yolmo Hotel unique?" and
   "What are the best experiences at Yolmo Hotel?", dining info, an OWNER user from env.
3. Modules: auth (argon2id, JWT cookies, refresh rotation, rate limit, optional TOTP), users + RBAC + AuditLog, rooms, experiences,
   faqs, content, posts, reviews, events inquiries, dining reservations, newsletter, settings, media (signed Cloudinary upload).
   Each module: routes/controller/service/repo/schema + integration tests (happy, validation, auth, RBAC, not found).
4. OpenAPI generation from Zod at /v1/docs; script to generate typed client into frontend/src/lib/api (CI drift check).
5. Mailer with React Email templates + BullMQ queue; Mailpit locally.
Verify: coverage ≥ 85% backend, `pnpm check` green, seed runs on a fresh DB. Update PROGRESS.md + README.
```
**Exit:** all non-booking APIs live and tested, typed client generated.

---
## Phase 4 — Public website
**Skills:** yolmo-design-system, yolmo-motion-icons, yolmo-content-voice, yolmo-seo-geo-aeo (basics)
```text
Phase 4. Read docs/DESIGN_SYSTEM.md §1, §6, §8, the Stitch exports and docs/SEO_GEO_AEO.md §4.
Load skills: yolmo-design-system, yolmo-motion-icons, yolmo-stitch-to-code, yolmo-content-voice, yolmo-seo-geo-aeo.

Build pages from ARCHITECTURE §2 using backend data (ISR + revalidate endpoint):
- Home: signature hero (terrace video + GSAP fog timeline + scroll scrub + glass booking bar), Collections slider (Embla:
  Room types / Tea lounge & tasting / Private dining & events — drag, keyboard, progress, active-card scale), The Magic of Ilam
  pinned 3-step GSAP story, Things to do grid, Dining teaser, reviews,
  FAQ block, journal teaser, newsletter, footer.
- /rooms + /rooms/[slug], /tea-lounge, /dining, /private-dining-events (enquiry form), /experiences + /experiences/[slug],
  /magic-of-ilam, /faq, /about, /contact (map, WhatsApp, Viber), /getting-here, /journal, legal pages, 404, error pages.
- Every page: answer-first intro paragraph, question H2s where natural, EN + NE message keys, loading.tsx skeletons, error.tsx.
- Copy uses "tasting" not "testing". No text or images copied from Four Seasons — structure only.
Room gallery uses Motion layoutId thumbnail→lightbox. Max one orchestrated motion moment per page.
Verify responsive 360→1920, axe 0 serious, reduced-motion pass, Lighthouse ≥ 90 at this stage, Playwright @smoke per page.
Merge to develop → check staging + client preview. Update logs.
```
**Exit:** whole public site navigable in EN and NE, real data from API.

---
## Phase 5 — Booking engine + payments
**Skills:** yolmo-booking-engine, yolmo-testing-qa
```text
Phase 5. Read docs/ARCHITECTURE.md §5–6 and the yolmo-booking-engine skill completely before writing code.

Backend: availability (prices incl. VAT/service charge from Settings, minNights, closed dates), hold with RoomNight unique-lock +
Idempotency-Key, checkout, Khalti v2 + eSewa v2 + card gateway adapters behind one PaymentProvider interface, server-side verification,
idempotent callbacks, expire-holds worker, cancellation per rate-plan policy, experience slot booking (atomic capacity update),
promo codes, booking confirmation + cancellation emails (EN/NE), magic-link "manage booking".
Frontend /book flow: search (dates with BS calendar toggle, guests) → room & rate select → add-ons → guest details → pay → confirmed
(with add-to-calendar, WhatsApp share). Booking state in URL + Zustand; hold countdown visible; double-click safe; back-button safe.
Tests: unit for price maths; integration for every route; the 20-parallel-holds concurrency test; Playwright full booking with sandbox
gateways (mock gateway server in CI). Update logs.
```
**Exit:** a guest can book a room and an experience end to end in sandbox; no race possible.

---
## Phase 6 — Admin dashboard
**Skills:** yolmo-admin-dashboard, yolmo-design-system, yolmo-testing-qa
```text
Phase 6. Read the yolmo-admin-dashboard skill. Build /admin in frontend (not localized, noindex, middleware auth guard):
login (+2FA), dashboard (today's arrivals/departures, occupancy, revenue MTD, pending enquiries), bookings (table, filters, detail,
status changes, walk-in/phone booking, refund note, CSV export), calendar (rooms × dates drag-free grid with colour states),
rooms & room types, rates (calendar bulk edit, close dates), experiences & slots, dining reservations, events pipeline,
guests, reviews moderation, content editor (ContentBlock per page, Tiptap for posts, FAQ ordering), media library, offers/promo
codes/vouchers, settings (taxes, policies, contacts), users & roles, audit log. Every save triggers frontend revalidation.
Must be usable by non-technical staff on a tablet. RBAC enforced on server; UI hides what a role can't do.
Tests: Playwright admin flows per role. Update logs.
```
**Exit:** staff can run the hotel content and bookings without a developer.

---
## Phase 7 — SEO · GEO · AEO · i18n · performance
**Skills:** yolmo-seo-geo-aeo, yolmo-content-voice
```text
Phase 7. Execute docs/SEO_GEO_AEO.md completely: generateMetadata everywhere, hreflang, sitemap, robots, dynamic OG images,
JSON-LD helpers for every type listed + snapshot tests, /llms.txt and /llms-full.txt from DB, FAQ hub (30+ Q&As EN/NE),
4 cornerstone journal posts (2-day Ilam itinerary, Ilam tea season guide, Kathmandu→Ilam travel guide, Ilam vs Darjeeling),
breadcrumbs, internal linking, image alt audit. Performance: meet ARCHITECTURE §8 budgets, Lighthouse CI ≥ 95 ×4 enforced.
Complete Nepali translations review list for a native speaker. Update logs.
```
**Exit:** Lighthouse ≥ 95 on every template, Rich Results valid, sitemap clean.

---
## Phase 8 — QA hardening & system error testing
**Skills:** yolmo-testing-qa
```text
Phase 8. Run docs/CICD_TESTING.md §2–3 in full against STAGING on Hostinger (production-like: Nginx, PM2 cluster, Postgres, Redis). Write missing tests, run k6 load test, ZAP baseline, cross-browser Playwright,
visual regression baselines, motion performance checks (4× CPU, reduced motion), PM2 reload under load (zero failed requests),
rollback rehearsal on staging, every error scenario in §3 with a test or a documented manual check. Fix everything; produce
docs/QA_REPORT.md (what was tested, results, residual risks). No P1/P2 bugs open. Update logs.
```
**Exit:** QA_REPORT.md signed off, all suites green.

---
## Phase 9 — Production on Hostinger + monitoring
**Skills:** yolmo-deployment
```text
Phase 9. Staging has passed Phase 8 QA. Follow docs/DEPLOYMENT.md §B–I for PRODUCTION on the Hostinger VPS.
Give me the commands to run myself step by step (PowerShell ssh, then server bash, clearly labelled), and wait for my
confirmation after each block: production DB + env files, Nginx prod site + certbot, PM2 startup, DNS cut-over (lower TTL first),
GitHub production environment with me as required reviewer, Sentry, UptimeRobot, backups cron + off-site + restore drill,
live payment keys. Then open the develop → main PR, I approve the deploy, run the go-live checklist §I and a rollback rehearsal.
Record every result in PROGRESS.md. Vercel stays as the client preview of develop only.
```
**Exit:** production live on Hostinger, monitored, backed up, rollback rehearsed; preview still mirrors develop.

---
## Phase 10 — Growth features
**Skills:** yolmo-booking-engine, yolmo-admin-dashboard, yolmo-content-voice
```text
Phase 10. Read docs/GROWTH_FEATURES.md. Propose the order (impact vs effort) for items 1–25, wait for my pick, then build in
small PRs: packages, add-ons, gift vouchers, influencer/referral codes, review engine, abandoned-hold recovery, pre-arrival emails,
WhatsApp/Viber deep links, weather + visibility chip, dynamic pricing helper. Each with tests and admin controls. Update logs.
```

---
## Phase 11 — Launch & post-launch
```text
Phase 11. Create docs/LAUNCH.md: Google Business Profile setup steps, Hotel Center free booking links, Search Console + Bing,
social profiles NAP check, first 30 days content calendar, KPI dashboard (direct booking share, conversion rate, ADR, RevPAR,
organic clicks, AI-referral traffic). Schedule a monthly `/qa` + dependency update routine. Update logs.
```
