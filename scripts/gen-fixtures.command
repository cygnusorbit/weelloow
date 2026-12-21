#!/bin/bash
# Rewrites tests/fixtures/editor/elements.json and tests/fixtures/documents/*.json of wee-builder from the live code (patch 956).
# Run it only after a deliberate change to element settings; then run run-php-tests.command and read the diff of the fixtures before pushing.
cd "$HOME/Desktop/weelloow" || exit 1
mkdir -p .patch-backups/test-full
npx wp-env run tests-cli --env-cwd=wp-content/plugins/wee-builder vendor/bin/phpunit /var/www/html/wp-content/themes/weelloow/.patch-backups/GenFixturesTest.php > .patch-backups/test-full/gen.txt 2>&1
echo done >> .patch-backups/test-full/gen.txt
