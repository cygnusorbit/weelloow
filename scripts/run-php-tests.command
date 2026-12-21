#!/bin/bash
cd "$HOME/Desktop/weelloow" || exit 1
OUT="$HOME/Desktop/weelloow/.patch-backups/test-full"; mkdir -p "$OUT"; rm -f "$OUT/done.txt"
npx wp-env start > "$OUT/start.txt" 2>&1
for d in wee-builder wee-builder-pro wee-white-label wee-core; do
  ( cd "$HOME/Desktop/$d" && composer update --no-interaction --no-progress > "$OUT/composer-$d.txt" 2>&1 )
done
npx wp-env run tests-cli --env-cwd=wp-content/plugins/wee-builder vendor/bin/phpunit > "$OUT/core.txt" 2>&1
npx wp-env run tests-cli --env-cwd=wp-content/plugins/wee-builder-pro env WEE_BUILDER_CORE_FILE=../wee-builder/wee-builder.php vendor/bin/phpunit > "$OUT/pro.txt" 2>&1
npx wp-env run tests-cli --env-cwd=wp-content/plugins/wee-white-label env WEE_BUILDER_CORE_FILE=../wee-builder/wee-builder.php vendor/bin/phpunit > "$OUT/wl.txt" 2>&1
npx wp-env run tests-cli --env-cwd=wp-content/plugins/wee-core env WEE_BUILDER_CORE_FILE=../wee-builder/wee-builder.php vendor/bin/phpunit > "$OUT/wc.txt" 2>&1
{ node -v; ls -d "$HOME/node_modules" "$HOME/Desktop/node_modules" 2>&1; } > "$OUT/jest-env.txt"
( cd "$HOME/Desktop/wee-builder" && NODE_PATH="$HOME/Desktop/weelloow/node_modules" node "$HOME/Desktop/weelloow/node_modules/.bin/wp-scripts" test-unit-js > "$OUT/jest.txt" 2>&1 )
python3 "$HOME/Desktop/weelloow/scripts/release.py" > "$OUT/release.txt" 2>&1
echo done > "$OUT/done.txt"
