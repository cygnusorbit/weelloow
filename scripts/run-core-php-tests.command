#!/bin/bash
# Core Wee-Builder PHPUnit only (no composer update, no release build).
export PATH="/opt/homebrew/bin:/usr/local/bin:$PATH"
cd "$HOME/Desktop/weelloow" || exit 1
OUT="$HOME/Desktop/weelloow/.patch-backups/test-full"; mkdir -p "$OUT"; rm -f "$OUT/core-only.done"
npx wp-env run tests-cli --env-cwd=wp-content/plugins/wee-builder vendor/bin/phpunit > "$OUT/core-only.txt" 2>&1
echo "exit=$?" >> "$OUT/core-only.txt"
echo done > "$OUT/core-only.done"
