#!/usr/bin/env bash
set -euo pipefail
umask 077
D="$HOME/.scc-worker"
REPO=aykutturgut19-ux/scc-development
mkdir -p "$D/state" "$D/tools"
exec 9>"$D/worker.lock"
flock -w 5 9 || exit 1
end=$((SECONDS+900))
# Fixed task registry: no executable text from GitHub.
while (( SECONDS < end-180 )); do
 rows=$(timeout 30 gh api --paginate "repos/$REPO/issues/1/comments?per_page=100" --jq '.[] | select(.user.login=="aykutturgut19-ux") | [.id, (.body|@base64)] | @tsv') || exit 2
 work=0
 while IFS=$'\t' read -r cid encoded; do
  [[ "$cid" =~ ^[0-9]+$ && -n "$encoded" ]] || continue
  body=$(printf '%s' "$encoded" | base64 -d) || continue
  pattern='^(SCC-O-[0-9]{3,8}) [|] READY [|] (connection-health|candidate-syntax|install-playwright)$'
  [[ "$body" =~ $pattern ]] || continue
  id=${BASH_REMATCH[1]}; task=${BASH_REMATCH[2]}
  (( SECONDS < end-180 )) || break
  [[ ! -f "$D/state/$id.sent" ]] || continue
  work=1
  if [[ -f "$D/state/$id.result" ]]; then
   result=$(cat "$D/state/$id.result")
  else
   result=FAILED
   case "$task" in
    connection-health)
     c=absent; g=absent; n=unverified; v=unverified
     timeout 15 codex login status >/dev/null 2>&1 && c=authenticated
     timeout 15 gh auth status >/dev/null 2>&1 && g=authenticated
     api=$(timeout 30 node "$D/connector-health.mjs" 2>/dev/null) || api="notion=probe_failed vercel=probe_failed"
     result="codex=$c github=$g $(printf '%s' "$api" | tr '\n' ' ')";;
    candidate-syntax)
     f="$D/work-SCC-V4-001/regression.test.cjs"
     if [[ -f "$f" && ! -L "$f" ]] && timeout 15 node --check "$f"; then result=SYNTAX_PASS_REVIEW_PENDING; fi;;
    install-playwright)
     if timeout 120 env -u NOTION_TOKEN -u VERCEL_TOKEN npm install --prefix "$D/tools/playwright" --ignore-scripts --no-audit --no-fund --save-exact @playwright/test@1.56.1 >/dev/null 2>&1 && node -e 'if(require(process.argv[1]).version!=="1.56.1")process.exit(1)' "$D/tools/playwright/node_modules/@playwright/test/package.json"; then result=PACKAGE_INSTALLED_1.56.1; fi;;
   esac
   printf '%s\n' "$result" > "$D/state/$id.tmp"
   mv "$D/state/$id.tmp" "$D/state/$id.result"
  fi
  if timeout 30 gh issue comment 1 --repo "$REPO" --body "$id | RESULT | $result"; then touch "$D/state/$id.sent"; fi
 done <<< "$rows"
 # No idle polling: exit when queue is drained.
 (( work )) || break
done
