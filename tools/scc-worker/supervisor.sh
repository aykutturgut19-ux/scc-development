#!/usr/bin/env bash
set -euo pipefail
umask 077
D="$HOME/.scc-worker"
mkdir -p "$D/state"
exec 8>"$D/supervisor.lock"
flock -n 8 || exit 0
# Maximum 30 minutes elapsed per manually started session, no keepalive.
end=$((SECONDS+1800))
while (( SECONDS+900 <= end )); do
 timeout 900 bash "$D/orchestrator.sh" 8>&- || echo "queue batch failed" >&2
 (( SECONDS+1020 <= end )) || break
 sleep 120
done
