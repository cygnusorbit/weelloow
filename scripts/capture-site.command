#!/bin/bash
# wee-patch-442: capture a site at 1440/768/390 x light/dark in Chromium, Firefox and Safari's engine (WebKit).
cd "$(dirname "$0")/capture" || exit 1
if ! command -v node >/dev/null 2>&1; then echo "Node.js is needed (https://nodejs.org)."; read -r -p "Press Enter to close"; exit 1; fi
read -r -p "URL to capture [http://localhost:8860/]: " URL
URL="${URL:-http://localhost:8860/}"
read -r -p "Extra pages, comma separated (e.g. /about,/pricing) [none]: " PAGES
read -r -p "Hover selectors (e.g. a.btn,button) [none]: " HOVER
read -r -p "Theme attribute for dark mode (e.g. data-theme) [none]: " ATTR
if [ ! -d node_modules ]; then
  echo "First run: installing Playwright and the three browser engines (about 500 MB)..."
  npm install && npx playwright install chromium firefox webkit || { read -r -p "Install failed. Press Enter to close"; exit 1; }
fi
ARGS=("$URL" --browsers chromium,firefox,webkit --out "$HOME/Desktop/weelloow/captures")
if [ -n "$PAGES" ]; then ARGS+=(--pages "/,$PAGES"); fi
if [ -n "$HOVER" ]; then ARGS+=(--hover "$HOVER"); fi
if [ -n "$ATTR" ]; then ARGS+=(--theme-attr "$ATTR"); fi
node capture.mjs "${ARGS[@]}"
OUT=$(ls -dt "$HOME/Desktop/weelloow/captures"/*/ 2>/dev/null | head -1)
[ -n "$OUT" ] && open "${OUT}index.html"
read -r -p "Press Enter to close"
