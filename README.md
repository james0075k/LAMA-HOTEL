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

## How to work (VS Code + Claude Code)
1. Put this whole folder at the repo root. Open it in VS Code. Start Claude Code.
2. Answer `docs/OPEN_QUESTIONS.md` (Claude will ask about anything left blank).
3. Generate screens in Google Stitch using `stitch/STITCH_PROMPTS.md`; export into `stitch/exports/`.
4. Type `/next-phase` — Claude reads progress, loads skills, and runs the next phase prompt.
5. When it finishes, type `/phase-review` — it checks exit criteria and updates this README.
6. Any time: `/qa` runs the full zero-error gate and reports.

## Docs map
- `docs/ARCHITECTURE.md` — system design, data model, API, booking concurrency, security
- `docs/DESIGN_SYSTEM.md` — brand, glassmorphism rules, tokens, components, motion
- `docs/SEO_GEO_AEO.md` — search, AI-answer and generative-engine optimisation
- `docs/CICD_TESTING.md` — pipelines, test pyramid, error testing
- `docs/DEPLOYMENT.md` — Hostinger VPS (prod + staging), Vercel preview, DNS, backups, rollback
- `infra/` — nginx, PM2 and deploy/backup scripts used on the VPS
- `docs/GROWTH_FEATURES.md` — features that bring direct bookings
- `docs/PHASE_PROMPTS.md` — the prompt for each phase
- `docs/PROGRESS.md` — live log Claude updates
- `docs/OPEN_QUESTIONS.md` — things only the hotel/owner can answer
