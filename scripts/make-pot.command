#!/bin/bash
# Generate translation templates (.pot) for every plugin into <plugin>/languages/ and the release zips after.
cd "$HOME/Desktop/weelloow" || exit 1
OUT="$HOME/Desktop/weelloow/.patch-backups/test-full"; mkdir -p "$OUT"; : > "$OUT/pot.txt"
for d in wee-builder wee-builder-pro wee-white-label wee-core; do
  npx wp-env run cli wp i18n make-pot "wp-content/plugins/$d" "wp-content/plugins/$d/languages/$d.pot" --slug="$d" --domain="$d" --exclude=node_modules,vendor,tests,build,dist >> "$OUT/pot.txt" 2>&1
done
python3 "$HOME/Desktop/weelloow/scripts/release.py" > "$OUT/release.txt" 2>&1
echo done >> "$OUT/pot.txt"
