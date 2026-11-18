# SCC Orchestrator — operating contract
- Stable supervisor, typed task registry, authenticated release channel, immutable releases.
- No shell commands from issue comments; issue IDs are scheduling signals only.
- Separate code generation, review, testing and publishing permissions.
- Candidate code stays isolated; no credentials in code-generation environment.
- Routine approved task classes need no per-task human approval.
- New permissions, secrets and production promotion are separate boundaries.
- Release activation requires verified signature from a separately controlled release key, health check and rollback.
- Codespaces idle suspension and free quota remain limits.
## Initial task registry
- connection-health: read-only status for Codex, GitHub, Notion, Vercel.
- candidate-review: export only reviewed source files, no logs or credentials.
- regression-test: run reviewed tests in isolated sandbox.
- dependency-install: exact approved versions, no lifecycle scripts by default.
- repair: generate candidate patch in isolated workspace, no direct production writes.
## Acceptance gates
Verify each connector independently; demonstrate queued task, result, restart recovery and failed-release rollback. Never infer live connection from a generated file.
