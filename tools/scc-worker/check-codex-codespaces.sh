#!/usr/bin/env bash
# Read-only, no token printing, no sessions started, no billing.
set -euo pipefail
status=0
if command -v codex >/dev/null 2>&1; then
  echo "CODEX_CLI=FOUND"
else
  echo "CODEX_CLI=NOT_FOUND"
  status=1
fi
if command -v gh >/dev/null 2>&1; then
  echo "GITHUB_CLI=FOUND"
  if gh auth status >/dev/null 2>&1; then
    echo "GITHUB_AUTH=OK"
    if gh codespace list --json name --limit 20 >/dev/null 2>&1; then
      echo "CODESPACES_LIST=ACCESSIBLE"
    else
      echo "CODESPACES_LIST=BLOCKED_OR_UNAVAILABLE"
      status=1
    fi
  else
    echo "GITHUB_AUTH=NOT_AUTHENTICATED"
    status=1
  fi
else
  echo "GITHUB_CLI=NOT_FOUND"
  status=1
fi
if [[ -n "${CODESPACES:-}" || -n "${CODESPACE_NAME:-}" ]]; then
  echo "CODESPACES_RUNTIME=DETECTED"
else
  echo "CODESPACES_RUNTIME=NOT_DETECTED"
fi
echo "DIAGNOSTIC_ONLY=YES"
exit "$status"
