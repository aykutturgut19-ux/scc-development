# Runtime validation 2026-11-20

Actual isolated assistant-container preflight (NOT user's Codespaces):
```
AVAILABLE node
AVAILABLE npm
MISSING pnpm
AVAILABLE python3
AVAILABLE git
MISSING codex
MISSING docker
PAPERCLIP_NODE_MIN_24_11 FAIL
```
Node version: v22.16.0. Paperclip requires a compatible runtime before installation. Do not modify user machine or production.
Upstream sources verified: https://github.com/paperclipai/paperclip (MIT); https://github.com/openai/symphony (Apache-2.0; experimental reference implementation, Codex dependency).
No Upstash connector returned from plugin discovery. Account authorization cannot be completed without user action. Codex Remote/App Server unavailable in this runtime; no authentication bypass.
Result: actual preflight executed; no installation falsely claimed; no service launched.
