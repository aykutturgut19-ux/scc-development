#!/usr/bin/env bash
set -euo pipefail
umask 077
D="$HOME/.scc-worker"
mkdir -p "$D"
REPO="aykutturgut19-ux/scc-development"
cd /workspaces/scc-development
exec 9>"$D/worker.lock"
flock -w 130 9 || exit 1
deadline=$((SECONDS+1800))
echo "SCC worker v2 started"
while (( SECONDS < deadline )); do
  rows=$(gh api --paginate "repos/$REPO/issues/1/comments?per_page=100" --jq '.[] | select(.user.login=="aykutturgut19-ux") | [.id, (.body|@base64)] | @tsv') || { sleep 120 9>&-; continue; }
  while IFS=$'\t' read -r cid encoded; do
    [[ "$cid" =~ ^[0-9]+$ && -n "$encoded" ]] || continue
    body=$(printf '%s' "$encoded" | base64 -d) || continue
    pattern='^(SCC-V2-[0-9]{3,8}) [|] READY [|] (git-status-v1|tool-inventory-v1)$'
    [[ "$body" =~ $pattern ]] || continue
    id=${BASH_REMATCH[1]}
    kind=${BASH_REMATCH[2]}
    [[ ! -e "$D/$id.started" ]] || continue
    (( SECONDS+180 < deadline )) || break
    touch "$D/$id.started"
    case "$kind" in
      git-status-v1)
        sha=$(git rev-parse HEAD)
        status=clean
        [[ -z "$(git status --porcelain)" ]] || status=dirty
        result="$sha $status";;
      tool-inventory-v1)
        result=""
        for tool in codex node npm uv docker; do
          if command -v "$tool" >/dev/null; then result="$result $tool=present"; else result="$result $tool=missing"; fi
        done;;
    esac
    if gh issue comment 1 --repo "$REPO" --body "$id | RESULT | $result"; then
      echo "$id DONE"
    else
      echo "$id REPORT_FAILED"
    fi
  done <<< "$rows"
  sleep 120 9>&-
done
echo "SCC worker v2 time limit reached"
