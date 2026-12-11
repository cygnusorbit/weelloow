#!/bin/bash
cd "$HOME/Desktop/weelloow" || exit 1
npx wp-env run tests-cli --env-cwd=wp-content/plugins/wee-builder-pro env WEE_BUILDER_CORE_FILE=../wee-builder/wee-builder.php vendor/bin/phpunit --filter TmpDiagTest > test-full/diag.txt 2>&1
echo done >> test-full/diag.txt
