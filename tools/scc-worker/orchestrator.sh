#!/usr/bin/env bash
set -euo pipefail
umask 077
D="$HOME/.scc-worker"
REPO=aykutturgut19-ux/scc-development
mkdir -p "$D/state" "$D/tools"
exec 9>"$D/worker.lock"
flock -w 5 9 || exit 1
end=$((SECONDS+900))
# Existing supervisor invokes this bounded, typed closure task. The permit is
# local and signed by the already trusted release authority; issue comments
# are never executable instructions. No installation or new service.
closure_batch() (
 set -euo pipefail
 local policy="$D/closure.schedule" sig="$D/closure.schedule.sig"
 local base role expires nonce pin scope checkout extra now stage runtime ledger historical source rev
 local fixed_scope=8615cc65ae3f050388b9fbbc24aa6f9ef175d4c1c1ae8c274a280869f9864925
 local central=6412536b68f073e8cae5d25f61a2f567b3aa7cc8
 local url=https://github.com/aykutturgut19-ux/scc-development.git
 local branch=development/issue59-worker-integration-20261129
 [[ -f "$policy" && ! -L "$policy" && -f "$sig" && ! -L "$sig" && -s "$D/release-signers" && ! -L "$D/release-signers" ]] || { echo SCC_CLOSURE_HELD_SIGNED_POLICY_REQUIRED; return 0; }
 ssh-keygen -Y verify -f "$D/release-signers" -I scc-release -n scc-closure-schedule -s "$sig" < "$policy" >/dev/null 2>&1 || { echo SCC_CLOSURE_HELD_POLICY_SIGNATURE; return 0; }
 [[ $(wc -l < "$policy") -eq 1 ]] || return 2
 read -r role base expires nonce pin scope checkout extra < "$policy"
 [[ "$role" = writer || "$role" = reviewer ]] || return 2
 [[ "$base" = 4895784c04f4d82a5f4fae9a901f735728bac21d && "$expires" =~ ^[0-9]{13}$ && "$nonce" =~ ^[a-f0-9]{32}$ && "$pin" =~ ^[a-f0-9]{64}$ && "$scope" = "$fixed_scope" && "$checkout" = /* && -z "$extra" ]] || return 2
 [[ "$pin" != 27b1a65f8176db9f6e47581504834f9442d9fa572b131f7b2bbb92c4f79d5511 && "$pin" != db4deaac96b130fbbdfad9614f8d00566a9aaad0c5eb3345c39cda1e71cbd3f0 ]] || return 2
 now=$(date +%s%3N)
 (( expires-now >= 600000 && expires-now <= 1800000 )) || { echo SCC_CLOSURE_HELD_POLICY_WINDOW; return 0; }
 [[ ! -e "$D/state/closure-$nonce.attempt" ]] || { echo SCC_CLOSURE_HELD_ALREADY_ATTEMPTED; return 0; }
 [[ -d "$checkout" && ! -L "$checkout" ]] || return 2
 [[ $(git -C "$checkout" rev-parse --is-inside-work-tree) = true ]] || return 2
 if [[ "$role" = writer ]]; then
  [[ "${CODESPACE_NAME:-}" = fluffy-doodle-gxpvj7rgxqpg2rwg && -z "${SCC_CLOSURE_MACHINE_GH_TOKEN:-}" ]] || return 2
  [[ -s "$HOME/.local/state/scc-mr32/closure-authority/machine-reviewer-public.pem" ]] || { echo SCC_CLOSURE_HELD_MACHINE_TRUST_REQUIRED; return 0; }
  [[ $(env -u GH_TOKEN -u GITHUB_TOKEN gh api user --jq .login) = aykutturgut19-ux ]] || return 2
  local budget
  budget=$(env -u GH_TOKEN -u GITHUB_TOKEN gh variable get SCC_CLOSURE_BUDGET_EXPIRES_AT -R "$REPO")
  [[ "$budget" =~ ^[0-9]{13}$ ]] && (( budget >= expires && budget-now <= 1800000 )) || { echo SCC_CLOSURE_HELD_CURRENT_SCOPED_BUDGET_REQUIRED; return 0; }
  [[ $(env -u GH_TOKEN -u GITHUB_TOKEN gh variable get SCC_ACTIONS_HARD_STOP_CONFIRMED -R "$REPO") = true && $(env -u GH_TOKEN -u GITHUB_TOKEN gh variable get SCC_WIDE_DISCOVERY_FREE_BUDGET_CONFIRMED -R "$REPO") = true && $(env -u GH_TOKEN -u GITHUB_TOKEN gh variable get SCC_CLOSURE_BUDGET_SCOPE_DIGEST -R "$REPO") = "$scope" && $(env -u GH_TOKEN -u GITHUB_TOKEN gh variable get SCC_CLOSURE_MACHINE_REVIEWER_CONFIRMED -R "$REPO") = true && $(env -u GH_TOKEN -u GITHUB_TOKEN gh variable get SCC_CLOSURE_MACHINE_REVIEWER_KEY_SHA256 -R "$REPO") = "$pin" ]] || return 2
 else
  [[ -z "${CODESPACE_NAME:-}" && -z "${GITHUB_ACTIONS:-}" && -z "${SCC_CLOSURE_REVIEWER_CHALLENGE_KEY_HEX:-}" && -n "${SCC_CLOSURE_MACHINE_GH_TOKEN:-}" && -n "${SCC_CLOSURE_MACHINE_GH_LOGIN:-}" && "${SCC_CLOSURE_MACHINE_GH_LOGIN:-}" != aykutturgut19-ux ]] || { echo SCC_CLOSURE_HELD_INDEPENDENT_HOST_REQUIRED; return 0; }
  [[ -s "$D/closure-reviewer-key.pem" && ! -L "$D/closure-reviewer-key.pem" ]] || { echo SCC_CLOSURE_HELD_MACHINE_KEY_REQUIRED; return 0; }
 fi
 stage=$(mktemp -d "$D/.closure.XXXXXX")
 local -a worktrees=()
 cleanup_closure() { local p; for p in "${worktrees[@]}"; do git -C "$checkout" worktree remove --force "$p" >/dev/null 2>&1 || :; done; rmdir "$stage" 2>/dev/null || :; }
 trap cleanup_closure EXIT
 git_auth(){
  if [[ "$role" = reviewer ]]; then
   env GH_TOKEN="$SCC_CLOSURE_MACHINE_GH_TOKEN" GIT_TERMINAL_PROMPT=0 git -c credential.helper= -c 'credential.helper=!gh auth git-credential' -c protocol.allow=never -c protocol.https.allow=always -C "$checkout" "$@"
  else
   env -u GH_TOKEN -u GITHUB_TOKEN GIT_TERMINAL_PROMPT=0 git -c credential.helper= -c 'credential.helper=!gh auth git-credential' -c protocol.allow=never -c protocol.https.allow=always -C "$checkout" "$@"
  fi
 }
 [[ $(git_auth ls-remote --exit-code --refs "$url" "refs/heads/$branch" | cut -f1) = "$base" && $(git_auth ls-remote --exit-code --refs "$url" refs/heads/scc/dynamic-queue-ledger | cut -f1) = "$central" ]] || { echo SCC_CLOSURE_HELD_AUTHORITY_CHANGED; return 0; }
 prepare_tree(){
  local dest="$1" sha="$2"
  git -C "$checkout" cat-file -e "$sha^{commit}" 2>/dev/null || git_auth fetch --no-tags --no-write-fetch-head "$url" "$sha" >&2
  git -C "$checkout" -c core.hooksPath=/dev/null worktree add --detach "$stage/$dest" "$sha" >&2
  worktrees+=("$stage/$dest")
  [[ $(git -C "$stage/$dest" rev-parse HEAD) = "$sha" ]] || return 2
 }
 prepare_tree runtime "$base"
 runtime="$stage/runtime"
 [[ $(git -C "$runtime" rev-parse HEAD:roadmap2/general-offline-coordinator/core.cjs) = 67079dd00522bc58607c084ee88528bc4d55ffd5 ]] || return 2
 [[ $(git -C "$runtime" rev-parse HEAD:roadmap2/general-offline-coordinator/run.cjs) = 290c815a3349e4a1becae29122d10209ae5a453c ]] || return 2
 [[ $(git -C "$runtime" rev-parse HEAD:roadmap2/general-offline-coordinator/closure-writer-host.cjs) = 564754a7944fbf21698f37b79bfae958cf8c7bd7 && $(git -C "$runtime" rev-parse HEAD:roadmap2/general-offline-coordinator/closure-reviewer-host.cjs) = f57add4956896212a7ec3a8a1a02aa7f44e3bc29 ]] || return 2
 for p in core.cjs run.cjs manifest.json closure-writer-host.cjs closure-reviewer-host.cjs; do
  [[ -f "$runtime/roadmap2/general-offline-coordinator/$p" && ! -L "$runtime/roadmap2/general-offline-coordinator/$p" ]] || return 2
  [[ $(git -C "$runtime" hash-object "roadmap2/general-offline-coordinator/$p") = "$(git -C "$runtime" rev-parse "HEAD:roadmap2/general-offline-coordinator/$p")" ]] || return 2
 done
 if [[ "$role" = reviewer ]]; then
  prepare_tree ledger "$central"
  prepare_tree historical 6547e9a0d708e436455c67b35587317b29919577
  prepare_tree source 32fa8b40d3822f487f788fae40bc8d7f0317a44d
 fi
 now=$(date +%s%3N); (( expires-now >= 540000 )) || { echo SCC_CLOSURE_HELD_POLICY_WINDOW; return 0; }
 # Reserve once before any possible remote action; uncertain results never retry.
 (set -o noclobber; printf '%s %s %s\n' "$role" "$base" "$now" > "$D/state/closure-$nonce.attempt") || return 2
 if [[ "$role" = reviewer ]]; then
  timeout --kill-after=10s 480 env -i PATH="$PATH" HOME="$HOME" LANG=C \
   SCC_CLOSURE_EXPECTED_DEVELOPMENT_HEAD="$base" SCC_CLOSURE_MACHINE_REVIEWER_KEY_SHA256="$pin" \
   SCC_CLOSURE_MACHINE_POLICY_EXPIRES_AT="$expires" SCC_CLOSURE_INDEPENDENT_MACHINE_ENABLED=true \
   SCC_CLOSURE_MACHINE_ALLOWED_SCOPE_DIGEST="$scope" SCC_CLOSURE_MACHINE_DECISION=resolve_development_observation \
   SCC_ACTIONS_HARD_STOP_CONFIRMED=true SCC_WIDE_DISCOVERY_FREE_BUDGET_CONFIRMED=true \
   SCC_CLOSURE_MACHINE_GH_TOKEN="$SCC_CLOSURE_MACHINE_GH_TOKEN" SCC_CLOSURE_MACHINE_GH_LOGIN="$SCC_CLOSURE_MACHINE_GH_LOGIN" \
   node "$runtime/roadmap2/general-offline-coordinator/run.cjs" --independent-machine-reviewer "$stage/ledger" "$stage/historical" "$stage/source" "$D/closure-reviewer-key.pem"
 else
  # Create only an unattached activation commit from exact trusted bytes. The
  # existing writer/reviewer handshake still controls the one real ref advance.
  local p=roadmap2/general-offline-coordinator/closure-writer-host.cjs blob tree
  local g=(env -u GH_TOKEN -u GITHUB_TOKEN gh api)
  node -e 'const fs=require("node:fs");const s=fs.readFileSync(process.argv[1],"utf8").trimEnd();process.stdout.write(s+"\n// machine closure activation "+process.argv[2]+"\n")' "$runtime/$p" "$nonce" > "$stage/activation.cjs"
  blob=$(node -e 'const fs=require("node:fs");process.stdout.write(JSON.stringify({content:fs.readFileSync(process.argv[1],"utf8"),encoding:"utf-8"}))' "$stage/activation.cjs" | "${g[@]}" --method POST "repos/$REPO/git/blobs" --input - --jq .sha)
  [[ "$blob" =~ ^[a-f0-9]{40}$ && "$blob" = "$(git -C "$runtime" hash-object "$stage/activation.cjs")" ]] || return 2
  tree=$(node -e 'process.stdout.write(JSON.stringify({base_tree:process.argv[1],tree:[{path:process.argv[2],mode:"100644",type:"blob",sha:process.argv[3]}]}))' "$(git -C "$runtime" rev-parse 'HEAD^{tree}')" "$p" "$blob" | "${g[@]}" --method POST "repos/$REPO/git/trees" --input - --jq .sha)
  [[ "$tree" =~ ^[a-f0-9]{40}$ ]] || return 2
  rev=$(node -e 'process.stdout.write(JSON.stringify({message:"scc: admit independent closure reviewer",tree:process.argv[1],parents:[process.argv[2]]}))' "$tree" "$base" | "${g[@]}" --method POST "repos/$REPO/git/commits" --input - --jq .sha)
  [[ "$rev" =~ ^[a-f0-9]{40}$ ]] || return 2
  rm -f "$stage/activation.cjs"
  (cd "$checkout"; timeout --kill-after=10s 480 env -i PATH="$PATH" HOME="$HOME" LANG=C CODESPACE_NAME="$CODESPACE_NAME" \
    SCC_CLOSURE_EXPECTED_DEVELOPMENT_HEAD="$base" SCC_CLOSURE_MACHINE_REVIEWER_KEY_SHA256="$pin" SCC_CLOSURE_MACHINE_AUTOMATION_ENABLED=true \
    node "$runtime/$p" "$rev")
 fi
)
# A configured closure host has a single role, not a general worker/credential mix.
# Missing signed authorization leaves the existing ordinary queue unchanged.
if [[ -e "$D/closure.schedule" || -e "$D/closure.schedule.sig" ]]; then
 closure_batch
 exit $?
fi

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
