#!/usr/bin/env bash
set -euo pipefail
umask 077
D="$HOME/.scc-worker"
mkdir -p "$D/releases"
# Only locally trusted signing key; no trust-on-first-use from repository.
[[ -s "$D/release-signers" ]] || { echo UPDATE_SIGNER_NOT_CONFIGURED; exit 2; }
repo=aykutturgut19-ux/scc-development
tmp=$(mktemp -d "$D/releases/.stage.XXXXXX")
trap 'rm -rf "$tmp"' EXIT
for f in release.manifest release.manifest.sig; do
 gh api "repos/$repo/contents/tools/scc-worker/$f?ref=scc-worker-v2-20261118" --jq .content | base64 -d > "$tmp/$f"
done
ssh-keygen -Y verify -f "$D/release-signers" -I scc-release -n scc-worker -s "$tmp/release.manifest.sig" < "$tmp/release.manifest"
read -r version sha digest extra < "$tmp/release.manifest"
[[ "$version" =~ ^[0-9]{1,9}$ && "$sha" =~ ^[a-f0-9]{40}$ && "$digest" =~ ^[a-f0-9]{64}$ && -z "$extra" ]]
old=$(cat "$D/release-version" 2>/dev/null || echo 0)
(( 10#$version > 10#$old )) || exit 0
gh api "repos/$repo/contents/tools/scc-worker/orchestrator.sh?ref=$sha" --jq .content | base64 -d > "$tmp/orchestrator.sh"
printf '%s  %s\n' "$digest" "$tmp/orchestrator.sh" | sha256sum -c -
bash -n "$tmp/orchestrator.sh"
(
 flock -w 5 9
 cp "$D/orchestrator.sh" "$D/orchestrator.previous.sh"
 mv "$tmp/orchestrator.sh" "$D/orchestrator.sh"
 printf '%s\n' "$version" > "$tmp/version"
 mv "$tmp/version" "$D/release-version"
) 9>"$D/worker.lock"
echo UPDATE_INSTALLED
