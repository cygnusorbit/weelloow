#!/bin/bash
cd "$HOME/Desktop/weelloow" || exit 1
npx wp-env run tests-cli wp eval-file wp-content/plugins/wee-builder/tests/tmp-gen.php > test-full/gen.txt 2>&1
echo done >> test-full/gen.txt
