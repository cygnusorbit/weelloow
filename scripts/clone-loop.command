#!/bin/bash
# wee-patch-1048: autonomous clone review loop. Usage: double-click, or: WP_USER=admin WP_PASS=... ./clone-loop.command <url> --run <run id>
cd "$(dirname "$0")/capture" || exit 1
URL="${1:-https://fontawesome.com/}"; shift
[ -z "$WP_PASS" ] && read -r -s -p "WordPress password for the local site (not stored): " WP_PASS && echo && export WP_PASS
node clone-loop.mjs "$URL" "$@"; code=$?
open "$HOME/Desktop/weelloow/.patch-backups/recon-out" 2>/dev/null
read -r -p "Finished with code $code. Press Enter to close"
