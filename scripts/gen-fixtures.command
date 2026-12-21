#!/bin/bash
cd "$HOME/Desktop/weelloow" || exit 1
mkdir -p .patch-backups/test-full
npx wp-env run tests-cli wp eval-file wp-content/plugins/wee-builder/tests/tmp-gen.php > .patch-backups/test-full/gen.txt 2>&1
echo done >> .patch-backups/test-full/gen.txt
