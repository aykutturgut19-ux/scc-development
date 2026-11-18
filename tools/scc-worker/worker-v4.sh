#!/usr/bin/env bash
set -euo pipefail
umask 077
D="$HOME/.scc-worker"
REPO="aykutturgut19-ux/scc-development"
cd /workspaces/scc-development
exec 9>"$D/worker.lock"
flock -w 130 9 || exit 1
deadline=$((SECONDS+1800))
echo "SCC worker v4 started"
while (( SECONDS+600 < deadline )); do
 rows=$(gh api --paginate "repos/$REPO/issues/1/comments?per_page=100" --jq '.[] | select(.user.login=="aykutturgut19-ux") | [.id, (.body|@base64)] | @tsv') || { sleep 60 9>&-; continue; }
 while IFS=$'\t' read -r cid encoded; do
  [[ "$cid" =~ ^[0-9]+$ && -n "$encoded" ]] || continue
  body=$(printf '%s' "$encoded" | base64 -d) || continue
  pattern='^(SCC-V4-[0-9]{3,8}) [|] READY [|] (analyst-regression-v1)$'
  [[ "$body" =~ $pattern ]] || continue
  id=${BASH_REMATCH[1]}
  [[ ! -e "$D/$id.started" ]] || continue
  (( SECONDS+600 < deadline )) || break
  touch "$D/$id.started"
  result=FAILED
  if timeout 90 git fetch --no-tags origin 5f57103cda8888b36db557690aed6cd0a35ddc66 >/dev/null 2>&1; then
   w="$D/work-$id"
   mkdir -p "$w"
   p=tools/examples/agency-agents/scc-master-dashboard-integration/phase4/preview-build/verify-analyst-mode.cjs
   if git show "5f57103cda8888b36db557690aed6cd0a35ddc66:$p" >"$w/verify.cjs"; then
    if (cd "$w"; git init -q; env -u GITHUB_TOKEN -u GH_TOKEN -u OPENROUTER_API_KEY -u VERCEL_TOKEN -u NOTION_TOKEN timeout 300 codex exec --sandbox workspace-write "Only create regression.test.cjs in this directory. Test verify.cjs with Node assert for empty hybrid guidance, wrong HTTP status, and array insights. Do not modify verify.cjs, install packages, access network, read credentials, or write elsewhere.") >"$D/$id.log" 2>&1 9>&-; then
     if git show "5f57103cda8888b36db557690aed6cd0a35ddc66:$p" | cmp -s - "$w/verify.cjs" && [[ -f "$w/regression.test.cjs" && ! -L "$w/regression.test.cjs" ]]; then
      result=CODE_CANDIDATE_READY_REVIEW
     fi
    fi
   fi
  fi
  gh issue comment 1 --repo "$REPO" --body "$id | RESULT | $result" || echo "$id REPORT_FAILED"
 done <<< "$rows"
 sleep 60 9>&-
done
echo "SCC worker v4 time limit reached"
