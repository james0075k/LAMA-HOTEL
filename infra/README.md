# infra — Hostinger VPS configuration
- `nginx/` — production + staging sites and shared proxy snippet (copy to /etc/nginx/…).
- `pm2/ecosystem.config.cjs` — web (Next.js standalone), api (Express), worker (BullMQ) per environment.
- `deploy/release.sh` — atomic release switch + migrations + smoke test + auto-rollback (called by GitHub Actions).
- `deploy/rollback.sh` — manual instant rollback to the previous release.
- `scripts/backup-db.sh` — encrypted nightly Postgres backup to off-site storage.
Full runbook: `../docs/DEPLOYMENT.md`.
