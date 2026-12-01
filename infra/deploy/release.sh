#!/usr/bin/env bash
# Usage (on the server): release.sh <staging|production> <git-sha>   — expects /tmp/release-<sha>.tgz
set -euo pipefail
# Non-interactive SSH: let corepack fetch the pnpm version pinned in package.json without asking.
export COREPACK_ENABLE_DOWNLOAD_PROMPT=0
ENV="$1"; SHA="$2"
BASE="/home/deploy/yolmo/$ENV"; REL="$BASE/releases/$SHA"; TGZ="/tmp/release-$SHA.tgz"
if [ "$ENV" = "production" ]; then WEB=3000; API=4000; else WEB=3100; API=4100; fi
PREV="$(readlink -f "$BASE/current" 2>/dev/null || true)"

echo "▶ Extracting $SHA → $REL"
mkdir -p "$REL" && tar -xzf "$TGZ" -C "$REL" && rm -f "$TGZ"

echo "▶ Backend dependencies + Prisma"
cd "$REL/backend"
pnpm install --prod --frozen-lockfile   # postinstall runs `prisma generate`
set -a; . "$BASE/shared/backend.env"; set +a
pnpm exec prisma migrate deploy        # reads DATABASE_URL via prisma.config.ts

switch_to() { ln -sfn "$1" "$BASE/current.tmp" && mv -Tf "$BASE/current.tmp" "$BASE/current"; }
reload() { cd "$BASE/current" && DEPLOY_ENV="$ENV" pm2 startOrReload infra/pm2/ecosystem.config.cjs --update-env && pm2 save; }
smoke() {
  for i in $(seq 1 20); do
    V=$(curl -fsS "http://127.0.0.1:$API/v1/healthz" | jq -r .version 2>/dev/null || true)
    if [ "$V" = "$1" ] && curl -fsS -o /dev/null "http://127.0.0.1:$API/v1/readyz" && curl -fsS -o /dev/null "http://127.0.0.1:$WEB/"; then return 0; fi
    sleep 3
  done
  return 1
}

echo "▶ Switching to $SHA and reloading"
switch_to "$REL"; reload
if smoke "$SHA"; then
  echo "✅ $ENV is running $SHA"
  # Pages built in CI couldn't reach the API: refresh every ISR tag now that the new release is live.
  REVALIDATE_SECRET=$(grep -E "^REVALIDATE_SECRET=" "$BASE/shared/frontend.env" | cut -d= -f2- || true)
  if [ -n "$REVALIDATE_SECRET" ]; then
    curl -fsS -X POST "http://127.0.0.1:$WEB/api/revalidate" -H "content-type: application/json" \n      -d "{\"secret\":\"$REVALIDATE_SECRET\",\"tags\":[\"rooms\",\"experiences\",\"faqs\",\"posts\",\"reviews\",\"settings\",\"content:home\",\"content:tea-lounge\",\"content:dining\",\"content:private-dining-events\",\"content:magic-of-ilam\",\"content:about\",\"content:getting-here\",\"content:legal-privacy\",\"content:legal-terms\",\"content:legal-cancellation\"]}" \n      -o /dev/null && echo "▶ ISR caches refreshed" || echo "⚠ ISR refresh failed (pages refresh within 5 minutes anyway)"
  fi
  ls -1dt "$BASE"/releases/* | tail -n +6 | xargs -r rm -rf   # keep last 5
else
  echo "❌ Smoke test failed — rolling back"
  if [ -n "$PREV" ]; then switch_to "$PREV"; reload; fi
  exit 1
fi
