#!/usr/bin/env python3
"""SCC one-shot GitHub issue bridge: fixed allowlist, no arbitrary issue execution."""
import fcntl
import json
import os
import re
import subprocess
import sys
from pathlib import Path

REPO = "aykutturgut19-ux/scc-development"
OWNER = "aykutturgut19-ux"
ROOT = Path(__file__).resolve().parents[2]
TASK = re.compile(r"^SCC-WORK-(\d{3,8}) \| READY \| (connection-health|ecosystem-audit)$")

def run(args, timeout=40):
    return subprocess.run(args, cwd=ROOT, text=True, capture_output=True,
                          timeout=timeout, check=True)

def main():
    if os.getenv("SCC_WORKER_ENABLE") != "1":
        print("BLOCKED: single-run approval SCC_WORKER_ENABLE=1 required")
        return 2
    directory = Path.home() / ".scc-worker"
    directory.mkdir(mode=0o700, exist_ok=True)
    with (directory / "issue-bridge.lock").open("w") as lock:
        try:
            fcntl.flock(lock, fcntl.LOCK_EX | fcntl.LOCK_NB)
        except BlockingIOError:
            print("BLOCKED: worker already running")
            return 2
        if not (ROOT / ".git").exists():
            print("BLOCKED: no Git checkout")
            return 2
        branch = run(["git", "branch", "--show-current"]).stdout.strip()
        if not branch or branch in ("main", "integration/freellmapi"):
            print("BLOCKED: protected branch")
            return 2
        if run(["git", "status", "--porcelain"]).stdout.strip():
            print("BLOCKED: dirty checkout")
            return 2
        raw = json.loads(run(["gh", "api",
            f"repos/{REPO}/issues/1/comments", "--paginate", "--slurp"],
            timeout=90).stdout)
        comments = [c for page in raw for c in page] if raw and isinstance(raw[0], list) else raw
        completed = set()
        for comment in comments:
            m = re.match(r"^SCC-WORK-(\d{3,8}) \| RESULT \|", comment.get("body", ""))
            if m:
                completed.add(m.group(1))
        tasks = []
        for comment in comments:
            if comment.get("user", {}).get("login") != OWNER:
                continue
            m = TASK.fullmatch(comment.get("body", "").strip())
            if m and m.group(1) not in completed:
                tasks.append((int(comment["id"]), m.group(1), m.group(2)))
        if not tasks:
            print("IDLE: no approved task")
            return 0
        _, task_id, kind = sorted(tasks)[0]
        status = "BLOCKED"
        try:
            if kind == "connection-health":
                run(["git", "rev-parse", "--verify", "HEAD"])
                run(["gh", "auth", "status"])
            else:
                prompt = ("Inspect the SCC ecosystem manifest and four priority tools. "
                          "Read-only. Do not modify files, deploy, use paid services, "
                          "or disclose secrets. Record findings locally.")
                run(["codex", "exec", "--sandbox", "read-only", prompt], timeout=600)
            status = "TESTED"
        except (subprocess.CalledProcessError, subprocess.TimeoutExpired, FileNotFoundError):
            pass
        message = (f"SCC-WORK-{task_id} | RESULT | {status} | "
                   f"task={kind} | branch={branch}")
        run(["gh", "issue", "comment", "1", "--repo", REPO, "--body", message])
        print(message)
        return 0 if status == "TESTED" else 1

if __name__ == "__main__":
    try:
        sys.exit(main())
    except (subprocess.CalledProcessError, subprocess.TimeoutExpired, ValueError, KeyError) as error:
        print(f"BLOCKED: infrastructure error ({type(error).__name__})", file=sys.stderr)
        sys.exit(2)
