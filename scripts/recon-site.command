#!/bin/bash
# wee-patch-995: capture a site for the Clone Engine at 1440/768/390 x light/dark in real Chromium.
cd "$(dirname "$0")/capture" || exit 1
if ! command -v node >/dev/null 2>&1; then echo "Node.js is needed (https://nodejs.org)."; read -r -p "Press Enter to close"; exit 1; fi
URL="${1:-http://localhost:8860/}"
if [ ! -d node_modules/playwright ]; then
  echo "First run: installing Playwright and Chromium (about 150 MB)..."
  npm install && npx playwright install chromium || { read -r -p "Install failed. Press Enter to close"; exit 1; }
fi
node recon.mjs "$URL" && open "$HOME/Desktop/weelloow/.patch-backups/recon-out"
echo
read -r -p "Done. Press Enter to close"
