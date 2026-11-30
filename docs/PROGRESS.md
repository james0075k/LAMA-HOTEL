# Progress log
Claude Code: add an entry at the end of every task. Newest at the top. Keep it short.

## Current phase: 1 — Scaffolding (code done; staging + preview setup pending)
**Next action:** push the repo to GitHub, then run the server/DNS/GitHub/Vercel setup blocks (Phase 1 step 5), then
first merge to `develop` (step 6).
**Blockers:** domain + Hostinger VPS (IP), GitHub repo URL, Vercel Pro vs staging-as-preview (`docs/OPEN_QUESTIONS.md` → Technical).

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
