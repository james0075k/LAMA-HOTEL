## What

<!-- One or two lines. Link the phase: "Phase N — …" -->

## Why

## How it was tested

<!-- Commands + results, e.g. `pnpm check` (frontend ✅ / backend ✅), Playwright, manual steps -->

## Screenshots / video

<!-- Required for UI or motion changes: 360 / 768 / 1440 widths -->

## Definition of done (docs/CICD_TESTING.md §4)

- [ ] `pnpm check` green in every folder I touched (lint → typecheck → test → build)
- [ ] Tests added/updated for new logic; no tests deleted or skipped to pass
- [ ] No `any`, no `@ts-ignore`, no disabled lint rules; every boundary validated with Zod
- [ ] No console errors; responsive at 360 / 768 / 1440; keyboard + screen reader pass
- [ ] `prefers-reduced-motion` respected (if motion changed)
- [ ] Copy in EN **and** NE message keys ("tasting", not "testing")
- [ ] Money in paisa, dates UTC → shown in Asia/Kathmandu (if touched)
- [ ] New env var? Added to env schema, both `.env.example`, GitHub env, VPS `shared/*.env`, Vercel, DEPLOYMENT.md
- [ ] Schema change? Migration included and backwards-compatible (expand → migrate → contract)
- [ ] No secrets committed
- [ ] `docs/PROGRESS.md` updated
- [ ] New dependency? One-line reason here:
