# ATOM AI — SCC Command Center (integration candidate)

This candidate registers six specialist agents behind one deterministic Ana Yönetici. It reuses the existing SCC read-only profiles for software, data and audit work, and adds separate read-only profiles for Cement Sales, Chemical Intelligence and Research.

## What is installed in this candidate
- `agent-catalog.json`: six agent definitions and the hard-stop execution contract.
- `provider-catalog.json`: provider inventory; every quota/status is explicitly `unverified` until current account evidence is attached.
- `routing-policy.json` and `router.cjs`: deterministic, no-model task classification.
- `test-router.cjs`: routing and hard-stop regression tests.
- `../roles/scc_sales.toml`, `scc_chemical.toml`, `scc_researcher.toml`: separate read-only role profiles.

## Important execution boundary
A role profile being registered does not mean a worker is executing. The current MR3 candidate has `MODEL_DISPATCH_APPROVED=false`; the central gateway rejects model dispatch while free-account and provider eligibility remain unverified. The router therefore classifies tasks only and records `dispatched:false`, `modelCalls:0`. It must not be represented as a live AI response.

No paid fallback, browser-supplied provider key, customer write, chemical-library write, CRM write, merge, deployment or production write is permitted. Cement Sales and Chemical Intelligence remain separate data domains. Independent audit is an additional read-only review, not an execution worker.

## Stitch handoff
The Stitch ZIP contains 16 HTML screen exports and one mascot image. They are visual source material, not a production React bundle. Import them as references during UI implementation; do not load the generated HTML directly into the production dashboard. The external Tailwind CDN is not accepted as a production dependency. Build the mascot launcher and chat drawer as native dashboard components under the existing application security policy.

## Local validation
Run:

```bash
node tools/atom-ai/test-router.cjs
```

Passing this test validates deterministic routing only; it is not evidence of provider access, live agent execution, Notion write access or production readiness.
