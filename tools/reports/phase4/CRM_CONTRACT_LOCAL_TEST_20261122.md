# SCC CRM adapter regression evidence — 2026-11-22

Scope: isolated `test/scc-crm-contract-20261122` branch. No production, CRM, SSO or Notion writes.

Input: `tools/examples/agency-agents/scc-master-dashboard-integration/phase4/api/crm.js` blob `a32d52695b9759b666a08e69675d0f0e63dc7283` and `tools/tests/scc-crm-contract.test.cjs` blob `88c26646abfce66787be6abfb27c85fd8b192636`, retrieved from GitHub connector and copied into a separate local test directory, preserving their text.

Execution: `node --check tools/tests/scc-crm-contract.test.cjs` PASS; `node --test tools/tests/scc-crm-contract.test.cjs` PASS 4/4, FAIL 0 (77 ms). Scenarios: reject invalid card type without fetching; deduplicate records and suppress untrusted URLs; fail closed on malformed source response; fail closed on non-OK source response. All upstream calls mocked. This is **not** a GitHub Actions run, live endpoint verification, browser regression, or proof of complete Notion synchronization.

Connectivity in this turn: Notion development memory fetch OK; GitHub recursive main tree OK SHA `dab60d639f151a79b1418894c6c3d8255f07f924` (488 entries); Vercel project get OK, project `prj_GzuV4gUW2DfIP6qiDNPGiOEvKGAD` with SSO enabled. No new deployment.

Remaining gates: actual CRM and KPI full-page ID reconciliation; customer count/74-factory mapping; calendar voice sync; animations and 3D; Agency Agents/Taste Skill/Impeccable/img2threejs real product invocations; mobile/desktop/iframe/auth browser regression; FreeLLMAPI/OpenRouter free-tier live checks; Codex local worker access; preview and zero-cost confirmation. Do not deploy or claim these passed without evidence.
