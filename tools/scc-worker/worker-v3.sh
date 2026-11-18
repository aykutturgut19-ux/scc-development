#!/usr/bin/env bash
set -euo pipefail
umask 077
D="$HOME/.scc-worker"
REPO="aykutturgut19-ux/scc-development"
cd /workspaces/scc-development
exec 9>"$D/worker.lock"
flock -w 130 9 || exit 1
deadline=$((SECONDS+1800))
echo "SCC worker v3 started"
while (( SECONDS+600 < deadline )); do
 rows=$(gh api --paginate "repos/$REPO/issues/1/comments?per_page=100" --jq '.[] | select(.user.login=="aykutturgut19-ux") | [.id, (.body|@base64)] | @tsv') || { sleep 120 9>&-; continue; }
 while IFS=$'\t' read -r cid encoded; do
  [[ "$cid" =~ ^[0-9]+$ && -n "$encoded" ]] || continue
  body=$(printf '%s' "$encoded" | base64 -d) || continue
  pattern='^(SCC-V3-[0-9]{3,8}) [|] READY [|] (analyst-test-v1|install-playwright-v1)$'
  [[ "$body" =~ $pattern ]] || continue
  id=${BASH_REMATCH[1]}; kind=${BASH_REMATCH[2]}
  [[ ! -e "$D/$id.started" ]] || continue
  (( SECONDS+600 < deadline )) || break
  touch "$D/$id.started"
  result=FAILED
  case "$kind" in
   analyst-test-v1)
    if timeout 120 git fetch --no-tags origin 5f57103cda8888b36db557690aed6cd0a35ddc66 >/dev/null 2>&1; then
     w="$D/work-$id"
     if git worktree add --detach "$w" 5f57103cda8888b36db557690aed6cd0a35ddc66 >/dev/null 2>&1; then
      p="$w/tools/examples/agency-agents/scc-master-dashboard-integration/phase4/preview-build/verify-analyst-mode.cjs"
      if timeout 60 node "$p" >"$D/$id.test.log" 2>&1; then result=NODE_TEST_PASS; fi
     fi
    fi;;
   install-playwright-v1)
    mkdir -p "$D/tools/playwright"
    if timeout 240 npm install --prefix "$D/tools/playwright" --ignore-scripts --no-audit --no-fund --save-exact @playwright/test@1.56.1 >"$D/$id.install.log" 2>&1 && node -e 'if(require(process.argv[1]).version!=="1.56.1")process.exit(1)' "$D/tools/playwright/node_modules/@playwright/test/package.json"; then result=PACKAGE_INSTALLED_1.56.1; fi;;
  esac
  gh issue comment 1 --repo "$REPO" --body "$id | RESULT | $result" || echo "$id REPORT_FAILED"
 done <<< "$rows"
 sleep 120 9>&-
done
echo "SCC worker v3 time limit reached"
