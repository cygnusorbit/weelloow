#!/bin/bash
# One-off: run only the wee-core HookSweepTest, 8 minute limit, output to .patch-backups/test-full/sweep.txt
cd "$HOME/Desktop/weelloow" || exit 1
OUT="$HOME/Desktop/weelloow/.patch-backups/test-full"; mkdir -p "$OUT"; rm -f "$OUT/sweep.txt" "$OUT/sweep-done.txt"
npx wp-env start > "$OUT/sweep-start.txt" 2>&1
( npx wp-env run tests-cli --env-cwd=wp-content/plugins/wee-core env WEE_BUILDER_CORE_FILE=../wee-builder/wee-builder.php vendor/bin/phpunit --filter HookSweepTest > "$OUT/sweep.txt" 2>&1; echo finished > "$OUT/sweep-done.txt" ) &
PID=$!
for i in $(seq 1 96); do [ -f "$OUT/sweep-done.txt" ] && break; sleep 5; done
[ -f "$OUT/sweep-done.txt" ] || { echo "TIMEOUT after 8 min" >> "$OUT/sweep.txt"; kill $PID 2>/dev/null; echo timeout > "$OUT/sweep-done.txt"; }
