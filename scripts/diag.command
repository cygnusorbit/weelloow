#!/bin/bash
cd "$HOME/Desktop/weelloow" || exit 1
mkdir -p .patch-backups/test-full
npx wp-env run tests-cli --env-cwd=wp-content/plugins/wee-builder-pro env WEE_BUILDER_CORE_FILE=../wee-builder/wee-builder.php vendor/bin/phpunit --filter TmpDiagTest > .patch-backups/test-full/diag.txt 2>&1
echo done >> .patch-backups/test-full/diag.txt
