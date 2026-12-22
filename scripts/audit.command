#!/bin/bash
# wee-patch-1080: the audit. Double-click, or: WP_USER=admin WP_PASS=... ./audit.command [--only repos,admin,editor]
cd "$(dirname "$0")/capture" || exit 1
[ -z "$WP_PASS" ] && read -r -s -p "WordPress password for the local site (not stored): " WP_PASS && echo && export WP_PASS
node audit.mjs "$@"; code=$?
open "$HOME/Desktop/weelloow/.patch-backups/audit-out" 2>/dev/null
read -r -p "Audit finished with code $code (0 = no FAIL). Press Enter to close"
