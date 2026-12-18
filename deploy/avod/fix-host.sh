#!/usr/bin/env bash
# The web server (vite preview) refuses a host name it does not know. Allows amaarami.com.
set -euo pipefail
APP_DIR="${APP_DIR:-/var/www/amaarami}"
PORT="${WEB_PORT:-3000}"
cd "$APP_DIR"
CONFIG=""
for name in vite.config.js vite.config.mjs vite.config.ts; do
  if [ -f "$name" ]; then CONFIG="$name"; break; fi
done
[ -n "$CONFIG" ] || { echo "STOP: no vite.config file in $APP_DIR"; exit 1; }

if grep -q 'amaarami\.com' "$CONFIG"; then
  echo "1/2 $CONFIG already allows amaarami.com"
else
  cp "$CONFIG" "$HOME/$CONFIG.before-fix-host"
  node - "$CONFIG" <<'JS'
const fs = require("fs");
const file = process.argv[2];
const before = fs.readFileSync(file, "utf8");
const hosts = 'allowedHosts: [".amaarami.com"],';
const after = /^\s*preview:\s*\{/m.test(before)
  ? before.replace(/^(\s*preview:\s*\{)/m, `$1 ${hosts}`)
  : before.replace(/defineConfig\(\{/, `defineConfig({\n  preview: { ${hosts} },`);
if (after === before) {
  console.error("STOP: this vite.config has another form. Nothing was changed.");
  process.exit(1);
}
fs.writeFileSync(file, after);
JS
  echo "1/2 $CONFIG now allows amaarami.com"
fi

echo "2/2 Restart"
pm2 restart amaarami-web
for _ in $(seq 1 20); do
  code="$(curl -s -o /dev/null -w '%{http_code}' -H 'Host: amaarami.com' "http://127.0.0.1:$PORT/" || true)"
  if [ "$code" = 200 ]; then echo "DONE. https://amaarami.com is open again."; exit 0; fi
  sleep 2
done
echo "Still not open (answer: $code). See: pm2 logs amaarami-web --lines 50"
exit 1
