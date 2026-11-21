# SCC Dashboard — Unslop Design review context (isolated experiment)

Status: PREPARED, NOT INSTALLED OR EXECUTED. Source: https://github.com/marcosnovo/unslop-design (MIT). This file is project context, not a scan result.

## Immutable design contract
- Preserve the user-approved dark purple/black 11-item sidebar, 4 KPI tiles, wide Turkey map, two right charts and 4 bottom cards. Do not replace with a new concept.
- Preserve existing routes, map clicks, SSO/auth, iframe behavior, CRM/Notion connections, Turkish labels, data semantics and accessibility.
- Never invent customer count, utilization, sales or activities; use verified records or a clear empty state.
- Work on a copy only; production and original dashboard are read-only.
- No paid AI calls, secrets, automated third-party install scripts or destructive edits.

## Input files
- tools/examples/agency-agents/scc-master-dashboard-integration/phase4/index.html
- tools/examples/agency-agents/scc-master-dashboard-integration/phase4/workspace.html
- tools/examples/agency-agents/scc-master-dashboard-integration/phase4/scc-data.js
- tools/examples/agency-agents/scc-master-dashboard-integration/phase4/DESIGN_TARGET.md

## Requested deliverables
1. Run the genuine unslop-design audit and score against the *full* dashboard source in a trusted sandbox; save raw output, version and command.
2. Produce an independent professional *copy* in this experiment branch, with before/after desktop (1440px) and mobile (390px, 320px) screenshots. Retain original untouched.
3. Explain each numbered suggestion, especially contrast, visual hierarchy, consistent spacing, iconography, chart readability, responsive overflow and reduced-motion behavior.
4. Run actual Node/browser regression, CRM/KPI read-only consistency, map click, mobile, iframe and unauthenticated access tests; record PASS/FAIL and logs.
5. Publish only an isolated protected preview after security and zero-cost checks; no production alias or Notion embed mutation.

## Current environment limitation
Connected GitHub API can create this isolated branch, but no verified local Codex or package-install runtime was available in this turn. The attempt to access GitHub from the local container failed with DNS resolution error. Thus unslop-design was NOT installed or run, and no before/after image or score exists yet. Do not report otherwise.
