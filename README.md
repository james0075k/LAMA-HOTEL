# Yolmo Hotel — Ilam, Nepal 🍃

Full-stack boutique hotel website: public site, direct room booking, experience booking
(tea tasting, cheese tasting, tea-garden walks), private dining & events enquiries,
and a staff admin dashboard. Built to stand out in Nepal on design, speed and search.

| | |
|---|---|
| Frontend | Next.js 15 (App Router, standalone), React 19, TypeScript, Tailwind v4, shadcn/ui, next-intl (EN/NE) |
| Motion & icons | Motion (LazyMotion) · GSAP ScrollTrigger (scroll stories) · Lenis smooth scroll · dotLottie · Lucide + lucide-animated · Embla |
| Backend | Node 22, Express 5, TypeScript, Zod, Prisma, PostgreSQL 16, Redis 7 (cache, jobs, ISR cache) |
| **Production** | **Hostinger VPS** — frontend + backend + PostgreSQL + Redis (Nginx + PM2), after full QA on staging |
| Staging | Same Hostinger VPS, separate apps + DB: `staging.` / `staging-api.` subdomains |
| Client preview | **Vercel** (frontend only, noindex, password) → staging API. Showcase only. |
| Payments | Khalti, eSewa (Nepal) · Stripe (international cards) |
| Media | Cloudinary (auto WebP/AVIF, responsive) |
| Email | Resend + React Email |
| Quality | Vitest, Supertest, Playwright, axe, Lighthouse CI, Sentry |
| Design source | Google Stitch → `stitch/` → `docs/DESIGN_SYSTEM.md` tokens |

**Contents:** [Architecture](#architecture-at-a-glance) · [Quick start](#quick-start-local-windows-11) · [Daily workflow](#daily-workflow) · [Working with Claude Code](#working-with-claude-code) · [Phase status](#phase-status) · [Repo layout](#repo-layout) · [Troubleshooting](#troubleshooting) · [Docs map](#docs-map)

## Architecture at a glance
![System architecture](docs/diagrams/01-system-architecture.svg)

More diagrams (PlantUML sources + rendered SVGs) in [`docs/diagrams/`](docs/diagrams/README.md):
[booking sequence](docs/diagrams/02-booking-sequence.svg) ·
[booking states](docs/diagrams/03-booking-states.svg) ·
[dev & release workflow](docs/diagrams/04-dev-workflow.svg) ·
[backend layers](docs/diagrams/05-backend-layers.svg).

## Quick start (local, Windows 11)

### 1. Prerequisites (once)
| Tool | Version | Check |
|---|---|---|
| Node.js | 22 LTS (`engines: >=22 <23`) | `node -v` |
| pnpm | 9.15.9 via corepack | `corepack enable` then `pnpm -v` |
| Git | any recent | `git --version` |
| Docker Desktop | optional — only for Redis + Mailpit (`pnpm db:up`) | `docker -v` |
| Java 11+ | optional — only to re-render diagrams | `java -version` |

No Docker? Fine: `pnpm db:local` runs a real PostgreSQL 16 without it, and the API runs without Redis on purpose
(memory cache / rate limits, mail logged instead of queued).

### 2. Backend — API on http://localhost:4000 (PowerShell, terminal 1 + 2)
```powershell
cd backend
Copy-Item .env.example .env       # dev defaults work as-is
pnpm install                      # also runs `prisma generate`
pnpm db:local                     # terminal 1: PostgreSQL 16 on :5433 (Docker users: pnpm db:up)
# terminal 2, in backend/:
pnpm db:deploy                    # apply migrations
pnpm db:seed                      # owner account + placeholder rooms/experiences/FAQs
pnpm dev                          # http://localhost:4000/v1/healthz · API docs: /v1/docs
```

### 3. Frontend — site on http://localhost:3000 (terminal 3)
```powershell
cd frontend
Copy-Item .env.example .env.local
pnpm install
pnpm dev                          # http://localhost:3000 · Nepali: /ne · staff: /admin/login
```
Sign in to `/admin/login` with `SEED_OWNER_EMAIL` / `SEED_OWNER_PASSWORD` from `backend/.env`.
Browser calls to `/v1/*` are proxied to the API, so cookies stay first-party.

### 4. Check everything is healthy
```powershell
cd backend;  pnpm check           # lint → typecheck → test → build (tests start their own throwaway Postgres)
cd ..\frontend; pnpm check
```
Optional: `pnpm dev:worker` (backend, needs `REDIS_URL`) for BullMQ jobs · `pnpm mock:gateway` for the card mock ·
end-to-end: `cd backend; pnpm e2e:stack` then `cd frontend; pnpm e2e:local`.

Per-app details: [`backend/README.md`](backend/README.md) · [`frontend/README.md`](frontend/README.md) ·
server side: [`infra/README.md`](infra/README.md) + [`docs/DEPLOYMENT.md`](docs/DEPLOYMENT.md).

## Daily workflow
![Development and release workflow](docs/diagrams/04-dev-workflow.svg)

1. **Start from `develop`:** `git switch develop; git pull; git switch -c feature/<short-name>`.
2. **Read first:** `docs/PROGRESS.md` (current phase + next action) → the phase in `docs/PHASE_PROMPTS.md`.
3. **Build in small steps:** test first for logic → smallest change → `pnpm check` in every folder you touched.
   Never commit red, never disable a lint rule or delete a test to get green.
4. **API changed?** `cd backend; pnpm openapi` and commit `openapi.json` + `frontend/src/lib/api/schema.d.ts` (CI checks drift).
5. **Schema changed?** `pnpm db:migrate` (creates a migration) — commit the migration folder.
6. **Commit** with conventional messages: `feat(booking): hold rooms for 15 minutes`, `fix(admin): …`, `docs: …`.
7. **Log it** in `docs/PROGRESS.md`, then open a PR `feature/*` → `develop` (what, why, how tested, screenshots).
8. **Merge to `develop`** → CI → Hostinger **staging** + Vercel **client preview** deploy automatically.
9. **Release:** PR `develop` → `main` → manual approval → production on Hostinger (smoke test, auto-rollback).

Golden rules (full list in [`CLAUDE.md`](CLAUDE.md) §5): money in integer **paisa**, dates stored UTC and shown in
`Asia/Kathmandu`, Zod at every boundary, no `any`, no secrets in git, copy says "tasting" not "testing".

## Working with Claude Code
Shared setup lives in git: [`CLAUDE.md`](CLAUDE.md) (rules) and [`.claude/`](.claude/README.md) (11 skills + 3 commands).
Personal files (`.claude/settings.local.json`, `CLAUDE.local.md`) are git-ignored.

1. Open the repo folder in VS Code and start Claude Code (install the recommended extensions when VS Code asks).
2. Answer `docs/OPEN_QUESTIONS.md` (Claude will ask about anything left blank that touches money, bookings, legal or brand).
3. Generate screens in Google Stitch using `stitch/STITCH_PROMPTS.md`; export into `stitch/exports/`.
4. `/next-phase` — Claude reads progress, loads the skills for that phase and runs its prompt.
5. `/phase-review` — checks the exit criteria with evidence and updates this README + `docs/PROGRESS.md`.
6. `/qa` — any time: runs the full zero-error gate in both apps and reports.

## Phase status
Claude Code updates this table (and `docs/PROGRESS.md`) at the end of every phase.

| # | Phase | Status | Exit check |
|---|---|---|---|
| 0 | Discovery, brief, architecture, skills, prompts (this kit) | ✅ Done | Kit files in repo |
| 1 | Scaffolding, tooling, CI, staging + Vercel preview pipeline | 🟡 Code done, server setup pending | `pnpm check` green, staging + preview URLs live |
| 2 | Design system + motion system from Stitch | 🟡 Code done, merge after Phase 1 deploy | Tokens, components, motion primitives, icons on `/styleguide` |
| 3 | Backend foundation (DB, auth, core APIs) | 🟡 Code done, merge after Phase 1 deploy | Schema migrated, seeded, API tests ≥ 85% |
| 4 | Public website pages | 🟡 Code done, merge + staging Lighthouse after Phase 1 deploy | All pages built, responsive 360→1920px |
| 5 | Booking engine + payments | 🟡 Code done (sandbox/mock); live keys + card gateway pending | End-to-end booking in sandbox for all 3 gateways |
| 6 | Admin dashboard | 🟡 Code done, verify with staff on staging | Staff can run rooms, rates, bookings, content |
| 7 | SEO · GEO · AEO · i18n · performance | 🟡 Code + performance pass done (local 94–100); confirm Lighthouse + Rich Results on staging | Lighthouse ≥ 95 ×4, rich results valid |
| 8 | QA hardening + error testing | 🟡 Local part in progress (branch `feature/phase-8-qa`; bugs 1–3 fixed, 0 open P1/P2 locally); staging suites wait for the server | E2E suite green, load test passed, 0 open P1/P2 |
| 9 | Production on Hostinger + monitoring (staging + Vercel preview set up in Phase 1) | ⬜ | Production live, backups + alerts + rollback rehearsed |
| 10 | Growth features | ⬜ | Vouchers, packages, reviews, referrals live |
| 11 | Launch + post-launch | ⬜ | Google Business, Search Console, analytics review |

## Phase 0 — what's already done
- Brief extracted from the client PDF: Collections slider (Room types / Tea lounge & tasting
  experience / Private dining & events), Room types, Tea tasting, "The Magic of Ilam", Things to
  do in Ilam, Dining (breakfast, lunch & dinner, open BBQ), FAQ ("What makes Yolmo Hotel unique?",
  "What are the best experiences at Yolmo Hotel?").
- Reference patterns from Four Seasons Maldives mapped to Yolmo sections (structure only).
- Architecture, data model, API surface, design system, SEO/GEO/AEO plan, CI/CD + deploy plan.
- 11 project skills (incl. motion & icons) + 3 slash commands for Claude Code.
- Stack review: PostgreSQL + Prisma kept over MongoDB (transactions + relational booking data).
- Hosting decision: Hostinger VPS = production (full stack); Vercel = client preview only.
- A copy-paste prompt for every phase in `docs/PHASE_PROMPTS.md`.
- Stitch prompts for every key screen in `stitch/STITCH_PROMPTS.md`.

## Repo layout
```
yolmo-hotel/
├─ CLAUDE.md              rules for Claude Code (and humans)
├─ .claude/               skills/ + commands/ for Claude Code (no effect on the apps)
├─ .github/workflows/     ci · deploy-staging · deploy-production · e2e
├─ docs/                  architecture, design system, SEO, deploy, prompts, progress, QA
│  └─ diagrams/           PlantUML sources + rendered SVGs
├─ stitch/                Google Stitch prompts + exported screens (design source)
├─ infra/                 nginx sites, PM2 ecosystem, release/rollback/backup scripts for the VPS
├─ frontend/              Next.js 15 — public site (EN/NE) + /admin      → :3000
└─ backend/               Express 5 + Prisma + PostgreSQL 16 + Redis 7   → :4000
```
The two apps are independent: each has its own `package.json`, lockfile, `.env.example` and `pnpm check`.

## Troubleshooting
| Symptom | Fix |
|---|---|
| `Port 3000/4000/4010 is in use`, or `.next` "EPERM / file locked" | A stopped dev server left a `node.exe` child running. End it in Task Manager (or `Get-Process node \| Stop-Process`), then retry. |
| `pnpm` not found / wrong version | `corepack enable` (run the terminal as admin once if it fails), then reopen the terminal. |
| API exits at boot with an env error | `backend/.env` is missing a value — compare with `backend/.env.example` (env is Zod-validated on purpose). |
| `Can't reach database server at localhost:5433` | Start `pnpm db:local` (or `pnpm db:up`) in its own terminal first. |
| Nepali text shows `?` in the DB | The database isn't UTF-8 — see `docs/DEPLOYMENT.md`; `db:local` already creates it as UTF-8. |
| Frontend shows no rooms / API errors | Is the API on :4000? Check `API_INTERNAL_URL` and `API_PROXY_TARGET` in `frontend/.env.local`. |
| Pages look different after changing `NEXT_PUBLIC_*` | Those are baked in at build time — restart `pnpm dev` / rebuild. |
| Diagram SVG out of date | `java -jar $HOME\plantuml.jar -tsvg docs\diagrams\*.puml` — see `docs/diagrams/README.md`. |

## Docs map
- `docs/ARCHITECTURE.md` — system design, data model, API, booking concurrency, security
- `docs/diagrams/` — PlantUML system, booking, workflow and backend diagrams
- `docs/DESIGN_SYSTEM.md` — brand, glassmorphism rules, tokens, components, motion
- `docs/SEO_GEO_AEO.md` — search, AI-answer and generative-engine optimisation
- `docs/CICD_TESTING.md` — pipelines, test pyramid, error testing
- `docs/DEPLOYMENT.md` — Hostinger VPS (prod + staging), Vercel preview, DNS, backups, rollback
- `infra/` — nginx, PM2 and deploy/backup scripts used on the VPS
- `docs/GROWTH_FEATURES.md` — features that bring direct bookings
- `docs/PHASE_PROMPTS.md` — the prompt for each phase
- `docs/PROGRESS.md` — live log Claude updates
- `docs/OPEN_QUESTIONS.md` — things only the hotel/owner can answer
- `docs/QA_REPORT.md` — Phase 8 test scenarios, bugs found and fixed
- `docs/STAFF_GUIDE.md` — how hotel staff use /admin
- `.claude/README.md` — Claude Code skills and slash commands
#   L A M A - H O T E L  
 