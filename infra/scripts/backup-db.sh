#!/usr/bin/env bash
# Cron (deploy user): 45 20 * * * /home/deploy/yolmo/production/current/infra/scripts/backup-db.sh   (20:45 UTC = 02:30 NPT)
set -euo pipefail
STAMP=$(date -u +%Y%m%dT%H%MZ); FILE="/home/deploy/backups/yolmo_prod_$STAMP.dump.age"
mkdir -p /home/deploy/backups
pg_dump -Fc "$BACKUP_DATABASE_URL" | age -r "$BACKUP_AGE_PUBLIC_KEY" > "$FILE"
rclone copy "$FILE" "offsite:yolmo-backups/daily/"
find /home/deploy/backups -name '*.age' -mtime +3 -delete      # keep 3 local copies
[ -n "${HEALTHCHECK_URL:-}" ] && curl -fsS -m 10 "$HEALTHCHECK_URL" > /dev/null
