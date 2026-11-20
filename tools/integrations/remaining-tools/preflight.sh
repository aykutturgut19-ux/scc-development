#!/usr/bin/env bash
# SCC isolated optional-tool preflight. No installs, secrets, services, or paid calls.
set -euo pipefail
echo "SCC optional tool runtime preflight"
for cmd in node npm pnpm python3 git codex docker; do
  if command -v "$cmd" >/dev/null 2>&1; then
    printf 'AVAILABLE %s %s\n' "$cmd" "$(command -v "$cmd")"
  else
    printf 'MISSING %s\n' "$cmd"
  fi
done
if command -v node >/dev/null 2>&1; then
  node -e 'const v=process.versions.node; console.log("NODE_VERSION",v,"PAPERCLIP_NODE_MIN_24_11",Number(v.split(".")[0])>24||(Number(v.split(".")[0])===24&&Number(v.split(".")[1])>=11)?"PASS":"FAIL")'
fi
echo "NO_INSTALL_PERFORMED; NO_EXTERNAL_SERVICE_STARTED"
