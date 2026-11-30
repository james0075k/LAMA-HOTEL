# CLAUDE.md — Yolmo Hotel (Ilam, Nepal)

> Claude Code reads this file automatically at the start of every session.
> It is the single source of truth for HOW we work. WHAT we build lives in `/docs`.
> Act as a **senior full-stack developer**: think about failure modes, performance on cheap phones,
> security and maintainability before writing code. Explain trade-offs in one or two lines.

## 1. What this project is
A luxury-boutique, full-stack hotel website for **Yolmo Hotel, Ilam, Nepal** — tea country.
Goal: the most beautiful and trustworthy hotel website in Nepal, with direct bookings,
experience bookings (tea tasting, cheese tasting, tea-garden walks), private dining & events
enquiries, and a simple admin dashboard the hotel staff can run without a developer.

Built the same way as our earlier projects (highlanddogchew.co.uk and the mining website):
phased delivery, a prompt per phase, skills for repeatable work, CI/CD.

Reference for structure and tone (NOT for copying text, images or code): fourseasons.com/maldives.

## 2. Environments (important)
| Env | Where | Purpose | Branch |
|---|---|---|---|
| local | Windows 11 laptop + Docker Desktop | development | feature branches |
| **client preview** | **Vercel** (frontend only) → calls the staging API on Hostinger | show the client progress; noindex, password-protected | `develop` |
| staging | **Hostinger VPS** — `staging.yolmohotel.com` + `staging-api.yolmohotel.com`, own DB | full-stack testing, payment sandbox, QA | `develop` |
| **production** | **Hostinger VPS** — `yolmohotel.com` + `api.yolmohotel.com` | live site: frontend + backend + PostgreSQL + Redis | `main` (manual approval) |

Production is **only** Hostinger, and only after staging passes the full QA gate. Vercel is a showcase,
never a production dependency — the code must not use Vercel-only features (no `@vercel/*` runtime
packages, no Vercel KV/Blob/Edge Config, no Vercel cron). Everything must run on a plain Node server.

## 3. Repo layout (two app folders, never mix them)
```
yolmo-hotel/
├─ CLAUDE.md              ← you are here (rules)
├─ README.md              ← status of every phase
├─ docs/                  ← architecture, design system, SEO, deploy, prompts, progress
├─ stitch/                ← Google Stitch prompts + exported screens (design source)
├─ infra/                 ← nginx sites, PM2 ecosystem, deploy + backup scripts for Hostinger
├─ .claude/skills/        ← project skills (load the relevant one before a task)
├─ .claude/commands/      ← slash commands: /next-phase, /phase-review, /qa
├─ .github/workflows/     ← CI, deploy-staging, deploy-production
├─ frontend/              ← Next.js 15 (App Router, output: 'standalone') — public site + /admin
└─ backend/               ← Node 22 + Express 5 + TypeScript + Prisma + PostgreSQL 16 + Redis
```

## 4. Stack (decided — don't swap without updating docs/ARCHITECTURE.md and asking)
- **Frontend:** Next.js 15, React 19, TypeScript strict, Tailwind CSS v4, shadcn/ui (Radix), next-intl (en/ne).
- **Motion:** Motion (`motion/react`, with LazyMotion) for UI · GSAP + ScrollTrigger for 2–3 scroll stories only ·
  Lenis smooth scroll (public site only) · dotLottie for custom micro-animations.
- **Icons:** Lucide React only (one icon language) + copied-in lucide-animated components for hover-animated icons.
- **Carousels/galleries:** Embla Carousel · yet-another-react-lightbox.
- **Data/forms:** TanStack Query · React Hook Form + Zod · Zustand (booking cart only).
- **Admin:** TanStack Table · Recharts · Tiptap · Sonner toasts · react-day-picker + nepali-date-converter.
- **Backend:** Express 5, Zod, Prisma, PostgreSQL 16, Redis 7 (cache, rate limit, BullMQ jobs, Next.js ISR cache), pino, Sentry.
- **Why PostgreSQL, not MongoDB:** bookings need ACID transactions and a unique `(roomId, date)` constraint to make double
  bookings impossible; data is relational (rooms → nights → bookings → payments); revenue/occupancy reports are SQL.
  MongoDB transactions need a replica set we would have to run ourselves. Decision is final unless the user changes it.

## 5. Non-negotiable rules ("god mode" still follows these)
1. **Read before you write.** Start of session: `docs/PROGRESS.md` → phase in `docs/PHASE_PROMPTS.md` → skills for that phase.
2. **One phase at a time.** Do not start Phase N+1 until Phase N exit criteria are all green.
3. **Zero-error gate before every commit:** `lint` → `typecheck` → `test` → `build` in the folder you touched.
   Never commit red, never disable a rule or delete a test to pass.
4. **TypeScript strict.** No `any` (use `unknown` + Zod). No `@ts-ignore`.
5. **Validate every boundary** with Zod: bodies, params, env vars, webhooks, third-party responses.
6. **Money is integers** in paisa. Dates stored UTC, shown in `Asia/Kathmandu`.
7. **No double bookings.** Inventory changes only inside a DB transaction (ARCHITECTURE §5).
8. **Secrets never in git.** Only `.env.example` files are committed.
9. **Design from `docs/DESIGN_SYSTEM.md` + `stitch/`**, tokens only, motion per the motion skill.
10. **Performance + accessibility are features:** WCAG 2.2 AA, Lighthouse ≥ 95 ×4 on a mid-range phone profile,
    `prefers-reduced-motion` fully respected.
11. **Copy says "tasting", not "testing"** (tea tasting, cheese tasting). FAQ, not "Fax".
12. **Update `docs/PROGRESS.md`** at the end of every task.
13. Unclear requirement → check `docs/OPEN_QUESTIONS.md`; still unclear and it affects money, bookings, legal or brand →
    ask one short question.

## 6. Dev environment
- **Windows 11, PowerShell**, VS Code + Claude Code. Keep npm scripts cross-platform (`cross-env`, `rimraf`, `npm-run-all`).
- Server commands (Hostinger) are bash over `ssh` from PowerShell — label them clearly as "on the server".
- Node 22 LTS, pnpm 9 (`corepack enable`). Each app folder has its own `package.json` + lockfile.
- Local services: `backend/docker-compose.yml` → postgres:16, redis:7, mailpit.

## 7. Commands
| Where | Command | Does |
|---|---|---|
| frontend | `pnpm dev` | Next.js on :3000 |
| backend | `pnpm dev` | API on :4000 |
| backend | `pnpm db:migrate` / `db:seed` / `db:studio` | Prisma |
| both | `pnpm check` | lint + typecheck + test + build (zero-error gate) |
| frontend | `pnpm e2e` / `pnpm lhci` | Playwright / Lighthouse CI |

## 8. Skills — load the one that matches the task
| Task | Skill |
|---|---|
| Starting/finishing a phase, planning | `yolmo-phase-workflow` |
| Structure, backend, API, DB | `yolmo-architecture` |
| Any UI, component, page | `yolmo-design-system` |
| Animation, scroll effects, icons, smooth scroll | `yolmo-motion-icons` |
| Stitch screens → code | `yolmo-stitch-to-code` |
| Rooms, availability, checkout, payments | `yolmo-booking-engine` |
| /admin features | `yolmo-admin-dashboard` |
| Metadata, schema.org, sitemap, llms.txt | `yolmo-seo-geo-aeo` |
| Any user-facing words | `yolmo-content-voice` |
| Tests, QA, bugs | `yolmo-testing-qa` |
| CI/CD, Hostinger, Vercel preview, monitoring | `yolmo-deployment` |

## 9. Branches & commits
- `feature/*` → PR into `develop` (deploys staging + Vercel preview) → PR `develop` → `main` (production, manual approval).
- Conventional commits: `feat(booking): hold rooms for 15 minutes`. One logical change per commit.
- PR description: what, why, how tested, screenshots/video for UI and motion.
