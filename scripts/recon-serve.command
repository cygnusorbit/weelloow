#!/bin/bash
# wee-patch-996: hand the latest recon JSON to the browser for 10 minutes.
cd "$(dirname "$0")/capture" || exit 1
node serve.mjs
