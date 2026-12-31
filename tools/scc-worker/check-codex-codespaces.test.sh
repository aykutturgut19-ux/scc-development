#!/usr/bin/env bash
set -euo pipefail
here="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
script="$here/check-codex-codespaces.sh"
bash -n "$script"
tmp="$(mktemp -d)"
trap 'rm -rf "$tmp"' EXIT
# Deterministic PATH: bash is available but codex/gh are absent.
ln -s "$(command -v bash)" "$tmp/bash"
out="$(PATH="$tmp" bash "$script" 2>&1)" && code=0 || code=$?
[[ "$code" -eq 1 ]]
[[ "$out" == *'CODEX_CLI=NOT_FOUND'* ]]
[[ "$out" == *'GITHUB_CLI=NOT_FOUND'* ]]
[[ "$out" == *'DIAGNOSTIC_ONLY=YES'* ]]
echo "SCC_WORKER_DIAGNOSTIC_PASS 4/4 checks"
