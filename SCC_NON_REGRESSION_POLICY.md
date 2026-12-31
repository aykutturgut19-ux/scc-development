# SCC immutable compatibility policy

**User requirement, 2026-11-20:** No development may break any previously working SCC function, installation, data, CRM/Notion mapping, KPI, map, dashboard, AI connection, privacy or production deployment.

All human and AI contributors MUST:
1. Make changes only in isolated feature branches; do not write production data or deploy without explicit review and validation.
2. Preserve existing contracts and behavior; add regression coverage before replacing an implementation.
3. Run current tests plus relevant CRM/KPI, mobile, auth, privacy, security and zero-cost checks. Report unknown/unverified outcomes honestly.
4. Keep a reversible change, rollback path, and reviewable PR. Never merge or deploy a failed/untested change.
5. Avoid modifying another tool's configuration or replacing an already working provider silently.
6. Maintain independence from ChatGPT Plus and avoid paid services without approval.

**Release gate:** PASS only when all applicable regression and integration checks succeed. Otherwise BLOCKED. A passing mock test is not proof of a live production integration.
