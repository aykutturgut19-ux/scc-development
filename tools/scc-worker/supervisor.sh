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
 if [[ -s "$D/release-signers" && -f "$D/update-signed.sh" ]]; then
  timeout 90 bash "$D/update-signed.sh" 8>&- || echo "update deferred; existing release retained" >&2
 else
  echo "update trust not configured" >&2
 fi
 timeout 900 bash "$D/orchestrator.sh" 8>&- || echo "queue batch failed" >&2
 # The closure batch is a single signed permit, not an idle polling session.
 # Its orchestrator owns the no-retry marker and the exact task pin.
 if [[ -e "$D/closure.schedule" || -e "$D/closure.schedule.sig" ]]; then
  break
 fi
 (( SECONDS+1020 <= end )) || break
 sleep 120
done
