#!/usr/bin/env bash
# Puts the free, ad-supported release on top of the code running on this server.
# Makes a full backup first and puts the old files back if the build fails.
set -euo pipefail

APP_DIR="${APP_DIR:-/var/www/amaarami}"
HERE="$(cd "$(dirname "$0")" && pwd)"
BACKUP="$HOME/amaarami-before-avod-$(date +%Y%m%d-%H%M%S).tgz"

cd "$APP_DIR"
[ -f server/src/index.js ] && [ -f server/.env ] || { echo "STOP: $APP_DIR is not the AmaarAmi folder."; exit 1; }
(cd "$HERE" && sha256sum --quiet -c files.tgz.sha256) || { echo "STOP: files.tgz is damaged. Copy it again."; exit 1; }

echo "1/5 Backup: $BACKUP"
(umask 077 && tar --exclude=./node_modules --exclude=./server/node_modules -czf "$BACKUP" .)
# A second run must not make "undo" return to the new version.
[ -f "$HERE/last-backup.txt" ] || echo "$BACKUP" > "$HERE/last-backup.txt"

put_back() {
  echo "FAILED. Putting the old files back. The site was not restarted."
  tar -tzf "$HERE/files.tgz" | grep -v '/$' | while read -r file; do rm -f "$file"; done
  tar -xzf "$BACKUP"
  exit 1
}
trap put_back ERR

echo "2/5 New files"
tar -xzf "$HERE/files.tgz"
while read -r file; do [ -z "$file" ] || rm -f "$file"; done < "$HERE/removed.txt"

echo "3/5 Build"
npm run build

echo "4/5 Login key"
secret="$(sed -n 's/^JWT_SECRET=//p' server/.env | tail -1 | tr -d "\"'\r")"
case "$secret" in binodanplus_super_secure*) secret="" ;; esac
if [ "${#secret}" -lt 32 ]; then
  new_secret="$(openssl rand -hex 48)"
  sed -i '/^JWT_SECRET=/d' server/.env
  printf '\nJWT_SECRET=%s\n' "$new_secret" >> server/.env
  echo "    A new private key was saved. Everyone has to sign in again."
else
  echo "    Already private, kept."
fi
trap - ERR

echo "5/5 Restart"
pm2 restart amaarami-api amaarami-web
for _ in $(seq 1 20); do
  if curl -fsS http://127.0.0.1:4000/api/v1/system/health >/dev/null 2>&1 &&
    curl -fsS -H "Host: amaarami.com" http://127.0.0.1:3000/ >/dev/null 2>&1; then
    echo "DONE. Open https://amaarami.com and https://amaarami.com/ads.txt"
    exit 0
  fi
  sleep 2
done
echo "The site does not answer. See: pm2 logs --lines 50"
echo "To go back: bash $HERE/undo.sh"
exit 1
