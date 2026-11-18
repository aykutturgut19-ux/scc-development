#!/usr/bin/env bash
set -euo pipefail
umask 077
D="$HOME/.scc-worker"
# Connection probe on startup; credentials stay in environment.
node "$D/connector-health.mjs"
# Existing bounded supervisor, not an unlimited keepalive.
exec bash "$D/supervisor.sh"
