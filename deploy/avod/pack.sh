#!/usr/bin/env bash
# Rebuilds files.tgz from the working copy. Run from the project folder.
set -euo pipefail
OUT=deploy/avod
STAGE="$(mktemp -d)"
trap 'rm -rf "$STAGE"' EXIT

# Server data, secrets, local settings and one-off upload scripts never ship.
skip='^(\.claude/|deploy/|server/data/|server/test/|server/\.env|server/src/lib/(hide_fake_features|ingest_|upload_))'
git diff HEAD --name-only --diff-filter=d 2>/dev/null >"$STAGE.list"
git ls-files --others --exclude-standard >>"$STAGE.list"
git diff HEAD --name-only --diff-filter=D 2>/dev/null | grep -Ev "$skip" >"$OUT/removed.txt" || true
grep -Ev "$skip" "$STAGE.list" | sort >"$STAGE.ship"
while read -r file; do
  mkdir -p "$STAGE/$(dirname "$file")"
  case "$file" in
    *.png | *.jpg | *.webp | *.ico) cp "$file" "$STAGE/$file" ;;
    *) tr -d '\r' <"$file" >"$STAGE/$file" ;;
  esac
done <"$STAGE.ship"
tar -C "$STAGE" --owner=0 --group=0 --mode='u=rwX,go=rX' -czf "$OUT/files.tgz" -T "$STAGE.ship"
(cd "$OUT" && sha256sum files.tgz >files.tgz.sha256)
wc -l <"$STAGE.ship"
rm -f "$STAGE.list" "$STAGE.ship"
