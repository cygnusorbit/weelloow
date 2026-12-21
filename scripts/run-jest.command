#!/bin/bash
# Wee-Builder Jest tests only (faster than run-php-tests.command). Output: .patch-backups/test-full/jest.txt, marker: .patch-backups/test-full/done-jest.txt
cd "$HOME/Desktop/weelloow" || exit 1
OUT="$HOME/Desktop/weelloow/.patch-backups/test-full"; mkdir -p "$OUT"; rm -f "$OUT/done-jest.txt"
{ node -v; ls -d "$HOME/node_modules" "$HOME/Desktop/node_modules" 2>&1; } > "$OUT/jest-env.txt"
( cd "$HOME/Desktop/wee-builder" && NODE_PATH="$HOME/Desktop/weelloow/node_modules" node "$HOME/Desktop/weelloow/node_modules/.bin/wp-scripts" test-unit-js > "$OUT/jest.txt" 2>&1 )
echo done > "$OUT/done-jest.txt"
