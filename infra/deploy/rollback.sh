#!/usr/bin/env bash
# Usage (on the server): rollback.sh <staging|production>  — switches to the previous release
set -euo pipefail
ENV="$1"; BASE="/home/deploy/yolmo/$ENV"
CUR="$(readlink -f "$BASE/current")"
PREV="$(ls -1dt "$BASE"/releases/* | grep -v "^$CUR$" | head -n1)"
[ -z "$PREV" ] && { echo "No previous release"; exit 1; }
ln -sfn "$PREV" "$BASE/current.tmp" && mv -Tf "$BASE/current.tmp" "$BASE/current"
cd "$BASE/current" && DEPLOY_ENV="$ENV" pm2 startOrReload infra/pm2/ecosystem.config.cjs --update-env && pm2 save
echo "Rolled back $ENV to $(basename "$PREV")"
