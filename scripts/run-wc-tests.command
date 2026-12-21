#!/bin/bash
# Wee-Core tests only (faster than run-php-tests.command). Output: .patch-backups/test-full/wc.txt, marker: .patch-backups/test-full/done-wc.txt
cd "$HOME/Desktop/weelloow" || exit 1
OUT="$HOME/Desktop/weelloow/.patch-backups/test-full"; mkdir -p "$OUT"; rm -f "$OUT/done-wc.txt"
npx wp-env start > "$OUT/start-wc.txt" 2>&1
npx wp-env run tests-cli --env-cwd=wp-content/plugins/wee-core env WEE_BUILDER_CORE_FILE=../wee-builder/wee-builder.php vendor/bin/phpunit > "$OUT/wc.txt" 2>&1
echo done > "$OUT/done-wc.txt"
