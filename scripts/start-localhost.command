#!/bin/bash
# Start the WeellooW local WordPress (wp-env) on http://localhost:8860
cd "$(dirname "$0")/.." || exit 1
if ! docker info >/dev/null 2>&1; then
  echo "Starting Docker Desktop..."
  open -a Docker
  until docker info >/dev/null 2>&1; do sleep 3; done
fi
npx wp-env start && open http://localhost:8860/wp-admin/
echo "Done. Close this window anytime; the site keeps running."
