# Claude Code setup for Yolmo Hotel

Everything here is **committed and shared** so every developer's Claude Code works the same way.
None of it is loaded by the apps — `frontend/` and `backend/` build and run without it.

| Path | What it is |
|---|---|
| `../CLAUDE.md` | Project rules Claude reads at the start of every session (stack, non-negotiables, commands) |
| `skills/<name>/SKILL.md` | Project skills — loaded when a task matches (see the table in `CLAUDE.md` §8) |
| `commands/next-phase.md` | `/next-phase` — read progress, load skills, run the next phase prompt |
| `commands/phase-review.md` | `/phase-review` — check the phase's exit criteria with evidence, update README + PROGRESS |
| `commands/qa.md` | `/qa` — run the full zero-error gate in both apps and report |

## Skills
| Skill | Use for |
|---|---|
| `yolmo-phase-workflow` | Start/finish a phase, planning, logging progress |
| `yolmo-architecture` | Structure, backend modules, API, Prisma schema, auth, caching, jobs |
| `yolmo-design-system` | Any UI: tokens, components, layout, glass over photos, admin look |
| `yolmo-motion-icons` | Motion, GSAP ScrollTrigger, Lenis, Embla, dotLottie, Lucide icons |
| `yolmo-stitch-to-code` | Google Stitch exports → Next.js components |
| `yolmo-booking-engine` | Availability, prices, holds, bookings, payments (Khalti, eSewa, card) |
| `yolmo-admin-dashboard` | `/admin` features, roles, reports, audit |
| `yolmo-seo-geo-aeo` | Metadata, JSON-LD, sitemap, hreflang, llms.txt, Core Web Vitals |
| `yolmo-content-voice` | Any user-facing words, EN + NE |
| `yolmo-testing-qa` | Tests, bugs, QA report, load/security/accessibility checks |
| `yolmo-deployment` | CI/CD, Hostinger VPS, Vercel preview, DNS, backups, rollbacks |

## Personal files (git-ignored)
`.claude/settings.local.json` (your own permissions), `CLAUDE.local.md` (your own notes) and `.claude/worktrees/`
stay on your machine. Put team-wide settings in `.claude/settings.json` instead.

## Adding a skill
Create `skills/<yolmo-name>/SKILL.md` with `name` + `description` front-matter (the description says *when* to use it),
add a row to `CLAUDE.md` §8 and to the table above.
