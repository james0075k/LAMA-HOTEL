---
name: yolmo-deployment
description: Use for CI/CD workflows, GitHub Actions, Hostinger VPS (production + staging full stack — Nginx, PM2, PostgreSQL, Redis, SSL), the Vercel client-preview setup, DNS, environment variables, backups, monitoring, releases and rollbacks for Yolmo Hotel.
---
# Deployment
Runbook: `docs/DEPLOYMENT.md`. Workflows in `.github/workflows/`.

## Rules
- **Production = Hostinger VPS only** (frontend + backend + Postgres + Redis). **Vercel = client preview of `develop` only**,
  pointing at the staging API. Nothing in the code may require Vercel.
- Flow: feature → `develop` (staging + preview) → full E2E on staging → PR to `main` → approved production deploy.
- Deploys only via `.github/workflows/_deploy-hostinger.yml` (build in CI, never on the VPS) + `infra/deploy/release.sh`.
- Releases are immutable folders + atomic `current` symlink; rollback = `infra/deploy/rollback.sh` or redeploy an older SHA.
- Migrations: `prisma migrate deploy` inside release.sh, backwards-compatible only (expand/contract).
- Smoke test must confirm the new SHA from `/v1/healthz`; failure → automatic rollback.
- Staging and preview are always noindex + password protected; production is the only indexable env (`NEXT_PUBLIC_ENV`).
- New env var = update `config/env.ts` (or frontend env schema), both `.env.example` files, GitHub environment vars/secrets,
  `shared/*.env` on the VPS, Vercel (if the preview needs it), and DEPLOYMENT.md — one PR.
- The user is on Windows PowerShell: give `ssh deploy@<host>` from PowerShell, then server bash separately, clearly labelled.
- Never print secrets. GitHub `production` environment has a required reviewer.
- Tag releases `vYYYY.MM.DD-N`; Sentry release = git SHA; source maps uploaded to Sentry, not served publicly.
