#!/usr/bin/env bash
set -euo pipefail
umask 077
D="$HOME/.scc-worker"
REPO=aykutturgut19-ux/scc-development
# Only the previously authorized fixed review task. Do not execute generated code.
f="$D/work-SCC-V4-001/regression.test.cjs"
[[ -f "$f" && ! -L "$f" ]] || exit 2
[[ "$(wc -c < "$f")" -le 8192 ]] || exit 3
node --check "$f"
sha=$(sha256sum "$f" | cut -d' ' -f1)
gh issue comment 1 --repo "$REPO" --body "SCC-V5-001 | RESULT | SYNTAX_PASS | sha256=$sha | content-review-pending"
