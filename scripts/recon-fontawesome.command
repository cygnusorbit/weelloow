#!/bin/bash
# one-off launcher: capture fontawesome.com for the Clone Engine
exec "$(dirname "$0")/recon-site.command" "https://fontawesome.com/"
