# Deployment — Hostinger VPS (production + staging) · Vercel (client preview only)

```
feature/* ──PR──▶ develop ──▶ CI green ──▶ deploy-staging.yml ──▶ staging.yolmohotel.com (Hostinger)
                     │                                      └──▶ Vercel builds develop ──▶ preview URL for the client
                     └──PR──▶ main ──▶ CI green ──▶ deploy-production.yml (manual approval) ──▶ yolmohotel.com (Hostinger)
```
Production only receives code that has already run on staging and passed `/qa` + the staging E2E suite.

## A. Request routing & cookies (read first — it avoids the classic CORS/cookie bugs)
- Browsers call the API **same-origin** at `/v1/*`:
  - Hostinger (prod/staging): Nginx sends `yolmohotel.com/v1/*` straight to the API on :4000 (no Next.js hop).
  - Vercel preview: a Next.js rewrite proxies `/v1/*` → `https://staging-api.yolmohotel.com/v1/*` (only when `API_PROXY_TARGET` is set).
- Server Components call `API_INTERNAL_URL` (`http://127.0.0.1:4000/v1` on the VPS; staging-api URL on Vercel).
- Result: auth cookies are always first-party (`SameSite=Lax`, `Secure`, `HttpOnly`), no CORS needed for the browser,
  admin login works on Safari/iOS everywhere. Cookie names include the env (`ylm_prod_at`, `ylm_stg_at`).
- `api.yolmohotel.com` is still served (same upstream) for payment-gateway callbacks/webhooks and future mobile apps.
- `NEXT_PUBLIC_*` values are baked in at build time → CI builds the frontend **separately** for staging and production.

## B. Hostinger VPS — one-time setup
**Plan:** KVM 2 or higher, Ubuntu 24.04. (Shared/Business web hosting is not enough for Next.js + API + Postgres + Redis.)

From PowerShell on your laptop:
```powershell
ssh root@<VPS_IP>
```
On the server (bash):
```bash
# users & firewall
adduser deploy && usermod -aG sudo deploy
mkdir -p /home/deploy/.ssh && cp ~/.ssh/authorized_keys /home/deploy/.ssh/ && chown -R deploy:deploy /home/deploy/.ssh
sed -i 's/^#\?PermitRootLogin.*/PermitRootLogin no/; s/^#\?PasswordAuthentication.*/PasswordAuthentication no/' /etc/ssh/sshd_config && systemctl restart ssh
ufw allow OpenSSH && ufw allow 'Nginx Full' && ufw enable
apt update && apt upgrade -y && apt install -y nginx postgresql-16 redis-server certbot python3-certbot-nginx fail2ban unattended-upgrades apache2-utils jq
# node + pnpm + pm2
curl -fsSL https://deb.nodesource.com/setup_22.x | bash - && apt install -y nodejs
corepack enable && npm i -g pm2 && sudo -u deploy pm2 install pm2-logrotate
# databases
sudo -u postgres psql -c "CREATE USER yolmo WITH PASSWORD '<strong>';"
# UTF-8 is required (Nepali text). template0 + explicit encoding avoids inheriting a non-UTF-8 default.
sudo -u postgres createdb -O yolmo -E UTF8 -T template0 --locale=C.UTF-8 yolmo_prod
sudo -u postgres createdb -O yolmo -E UTF8 -T template0 --locale=C.UTF-8 yolmo_staging
# redis: bind localhost only, set maxmemory 512mb + allkeys-lru for cache db, requirepass
# folders
sudo -u deploy mkdir -p /home/deploy/yolmo/{production,staging}/{releases,shared}
```
Put real env files in `/home/deploy/yolmo/<env>/shared/` (`frontend.env`, `backend.env`, chmod 600) — copied from the `.env.example` files.
On Hostinger set `API_PROXY_TARGET=` and `PREVIEW_BASIC_AUTH=` **empty** in `frontend.env` (Nginx routes `/v1` and does staging basic auth),
`API_INTERNAL_URL=http://127.0.0.1:<4000|4100>/v1`, and `REDIS_URL` with a DB index per env (`/0` prod, `/1` staging).
Backend `COOKIE_PREFIX`: `ylm_prod` / `ylm_stg`. `JWT_*` secrets ≥ 32 chars (`openssl rand -base64 48`), `TOTP_ENC_KEY` = `openssl rand -base64 32`
(never change it after staff enable two-step sign-in), `REDIS_URL` and `SMTP_URL` (Resend SMTP) are **required** in production — the API refuses
to boot otherwise. Optional: `STAFF_NOTIFY_EMAIL` (enquiry alerts), `CLOUDINARY_URL` (photo uploads), `LOGIN_RATE_LIMIT`, `ARGON2_MEMORY_KIB`.
First deploy of an environment: `pnpm db:seed` with `SEED_OWNER_EMAIL` / `SEED_OWNER_PASSWORD` (12+ chars) creates the owner account and
placeholder rooms/experiences (marked [[TODO]] — replace in /admin before launch).

Nginx: copy `infra/nginx/*.conf` to `/etc/nginx/sites-available/`, symlink into `sites-enabled`, then:
```bash
htpasswd -c /etc/nginx/.htpasswd-staging yolmo          # staging basic auth
nginx -t && systemctl reload nginx
certbot --nginx -d yolmohotel.com -d www.yolmohotel.com -d api.yolmohotel.com -d staging.yolmohotel.com -d staging-api.yolmohotel.com
```
PM2: `pm2 start /home/deploy/yolmo/production/current/infra/pm2/ecosystem.config.cjs --env production` after the first deploy,
then `pm2 save && pm2 startup` (run the printed command as root).

## C. DNS (Hostinger hPanel → Domains → DNS zone)
| Type | Name | Value |
|---|---|---|
| A | @ | `<VPS_IP>` |
| A | www | `<VPS_IP>` (Nginx redirects www → apex) |
| A | api | `<VPS_IP>` |
| A | staging | `<VPS_IP>` |
| A | staging-api | `<VPS_IP>` |
| CNAME | preview | `cname.vercel-dns.com` (optional nicer client preview URL) |
| MX / TXT | @ | mail provider + SPF, DKIM (incl. Resend), DMARC `p=quarantine` |
Lower TTL to 300 a day before go-live.

## D. Deploy pipeline (GitHub Actions → VPS)
1. CI job builds in GitHub's runner (not on the VPS):
   - frontend `next build` with that env's `NEXT_PUBLIC_*` → package `.next/standalone` + `.next/static` + `public`
   - backend `tsup` build → `dist/`, `package.json`, lockfile, `prisma/`
   - `infra/` folder → one tarball `release-<sha>.tgz`
2. `scp` tarball to the VPS, then run `infra/deploy/release.sh <env> <sha>` over SSH, which:
   extract to `releases/<sha>` → link `shared/*.env` → `pnpm install --prod --frozen-lockfile` + `prisma generate` (backend) →
   `prisma migrate deploy` → atomically switch `current` symlink → `pm2 startOrReload` (zero-downtime cluster reload) →
   smoke test (`/v1/healthz` must report the **new SHA**, homepage 200, `/v1/readyz` 200) → on failure switch back to the previous
   release and reload → keep the last 5 releases → after a successful smoke test, POST every ISR tag to the new frontend's
   `/api/revalidate` (secret from `shared/frontend.env`) so cached pages pick up content that changed meanwhile.
3. Production job uses the GitHub `production` environment with **required reviewer** (you approve the deploy).

GitHub secrets: `VPS_HOST`, `VPS_USER` (deploy), `VPS_SSH_KEY`, `VPS_KNOWN_HOSTS`, plus build-time vars per environment
(`NEXT_PUBLIC_SITE_URL`, `NEXT_PUBLIC_GA_ID`, `NEXT_PUBLIC_CLOUDINARY_CLOUD`, `SENTRY_AUTH_TOKEN`…).

Phase 4 env additions: backend `FORM_RATE_LIMIT_PER_HOUR` (public form posts per IP per hour, default 10 — raise only in
CI/E2E); frontend `NEXT_PUBLIC_NE_INDEXABLE` (default unset → Nepali pages noindex until a native speaker has reviewed them).

Phase 5 env additions (backend, `shared/backend.env`):
- `PAYMENTS_MODE` — `sandbox` on staging, **`live` only in production** (switches Khalti/eSewa endpoints).
- `KHALTI_SECRET_KEY` (sandbox key from test-admin.khalti.com on staging, live key in production); `KHALTI_BASE_URL`
  only to override (tests).
- `ESEWA_PRODUCT_CODE` + `ESEWA_SECRET_KEY` (EPAYTEST + the published sandbox secret on staging; merchant values in
  production); `ESEWA_FORM_URL` / `ESEWA_STATUS_URL` only to override.
- `CARD_GATEWAY` — empty until the card gateway is chosen (OPEN_QUESTIONS). `mock` + `MOCK_GATEWAY_URL` are for dev/CI
  only; the API refuses to boot with `mock` and `PAYMENTS_MODE=live`.
- A payment method appears to guests only when its keys are set. Gateway return URLs are
  `https://<site>/v1/payments/{khalti|esewa|card}/return…` — same origin, so Nginx's existing `/v1` route covers them;
  register the Khalti/eSewa return URL domain with each merchant account.
- **Never** set `SEED_DEMO_SLOTS` on staging or production (the seed refuses it in production anyway): real experience
  sessions are created by staff in /admin.
- The PM2 `worker` now also runs the every-minute `expire-holds` job (BullMQ job scheduler, once per cluster). Without
  Redis (local dev) the API runs it on an interval instead.

Migrations must be backwards-compatible (expand → migrate → contract) so a code rollback never breaks on the new schema.

## E. Vercel — client preview (showcase only)
1. Import the repo → **Root Directory `frontend`**. Settings → Git → **Production Branch = `develop`** (so the stable Vercel URL
   always shows the latest staging-quality build). `frontend/vercel.json` already sets the install/build commands
   (pnpm via corepack), the Mumbai region (`bom1`, closest to Nepal) and skips `main` builds — nothing else to set
   under Build & Development. It is config only; the app never imports anything from Vercel.
   The site builds even when the staging API is unreachable (pages render on request and fill in once it is up).
2. Env vars: `NEXT_PUBLIC_ENV=preview`, `NEXT_PUBLIC_SITE_URL=https://preview.yolmohotel.com` (or the vercel.app URL),
   `API_PROXY_TARGET=https://staging-api.yolmohotel.com`, `API_INTERNAL_URL=https://staging-api.yolmohotel.com/v1`,
   `PREVIEW_BASIC_AUTH=user:pass`, `REVALIDATE_SECRET` (staging value). No `REDIS_URL` → default cache handler.
3. Middleware enforces basic auth and sends `X-Robots-Tag: noindex` whenever `NEXT_PUBLIC_ENV` is `preview` or `staging`;
   a small "Preview — not the live site" banner shows.
4. Staging backend env `REVALIDATE_TARGETS` includes the preview URL, so admin edits on staging refresh the preview too.
5. Plan note: Vercel Hobby is for non-commercial use. For client work use Pro, or drop Vercel and give the client
   `staging.yolmohotel.com` (already password-protected) — nothing in the code depends on Vercel.

## F. Backups & recovery
- `infra/scripts/backup-db.sh` via cron at 02:30 NPT: `pg_dump -Fc yolmo_prod` → `age`-encrypted → upload to Backblaze B2 / Cloudflare R2
  (rclone); keep 30 daily + 12 monthly; Healthchecks.io ping so a missed backup alerts you.
- Hostinger weekly VPS snapshot as a second layer.
- Monthly restore drill into `yolmo_restore_test`, logged in PROGRESS.md. RPO 24 h (enable WAL archiving later for minutes), RTO 2 h.

## G. Rollback runbook
- Fast (code): on server `bash ~/yolmo/production/current/infra/deploy/rollback.sh production` → previous release + reload + smoke test.
- Or re-run `deploy-production.yml` with an older SHA (workflow_dispatch input).
- DB: restore from dump only if a migration damaged data — rehearse on staging first.

## H. Monitoring
Sentry (frontend + backend, release = SHA, source maps uploaded then deleted from the server) · UptimeRobot: `/`, `/v1/readyz`,
staging · PM2 logs rotated (14 days) · `pm2 monit` · Netdata or Hostinger metrics for CPU/RAM/disk · alert at 80% disk ·
daily ops email to the owner.

## I. Go-live checklist
SSL A+ (ssllabs) · securityheaders.com A · `NEXT_PUBLIC_ENV=production` (indexable) and staging/preview noindex verified ·
sitemaps submitted · GA4/Clarity firing · Sentry release visible · uptime monitors green · payment keys switched to live ·
real NPR 10 booking paid and refunded on Khalti and eSewa · emails land in inbox (mail-tester ≥ 9/10) ·
backup ran and restore tested · rollback rehearsed once on production · GBP booking link set.
