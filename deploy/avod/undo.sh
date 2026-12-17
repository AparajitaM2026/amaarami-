#!/usr/bin/env bash
# Puts back the code from before apply.sh. Tickets, settings and .env stay as they are now.
set -euo pipefail

APP_DIR="${APP_DIR:-/var/www/amaarami}"
HERE="$(cd "$(dirname "$0")" && pwd)"
BACKUP="$(cat "$HERE/last-backup.txt")"

cd "$APP_DIR"
tar -tzf "$HERE/files.tgz" | grep -v '/$' | while read -r file; do rm -f "$file"; done
tar -xzf "$BACKUP" --exclude=./server/.env --exclude=./server/data
npm run build
pm2 restart amaarami-api amaarami-web --update-env
echo "The old version is back."
