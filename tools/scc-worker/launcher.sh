#!/usr/bin/env bash
# Stable launcher: only locally approved immutable releases; never execute issue text.
set -euo pipefail
umask 077
D="$HOME/.scc-worker"
mkdir -p "$D/releases"
exec 8>"$D/launcher.lock"
flock -n 8 || exit 0
REPO=aykutturgut19-ux/scc-development
# A locally approved SHA and SHA256 are required for each release.
read -r sha digest < "$D/approved-release"
[[ "$sha" =~ ^[a-f0-9]{40}$ && "$digest" =~ ^[a-f0-9]{64}$ ]] || exit 2
tmp=$(mktemp "$D/releases/.candidate.XXXXXX")
trap 'rm -f "$tmp"' EXIT
gh api "repos/$REPO/contents/tools/scc-worker/worker-v5.sh?ref=$sha" --jq .content | base64 -d > "$tmp"
printf '%s  %s\n' "$digest" "$tmp" | sha256sum -c -
bash -n "$tmp"
install -m 700 "$tmp" "$D/releases/$sha.sh"
# One bounded session, no automatic restart that consumes cloud quota.
if timeout 1800 bash "$D/releases/$sha.sh" 8>&-; then
 printf '%s\n' "$sha" > "$D/last-successful-release"
else
 echo "Release failed; previous release retained. Restart requires explicit approval." >&2
 exit 1
fi
