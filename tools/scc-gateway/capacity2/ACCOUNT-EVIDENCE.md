# Capacity 2.0 — account gate (2026-11-28)
This branch is an isolated prototype, not a live quota change. Public plan ceilings are not account entitlements.
- Groq GPT-OSS 120B: published 30 RPM / 1000 RPD / 8000 TPM / 200000 TPD; check organization-specific limits, separate input/output limits and actual remaining usage. https://console.groq.com/docs/rate-limits ; https://console.groq.com/docs/your-data
- Cloudflare Workers AI: 10000 neurons/day, UTC; Granite micro 1542 input and 10158 output neurons per million tokens. Existing owner-attested free lease ends 2026-12-05 16:29 UTC; no verified current neuron baseline. https://developers.cloudflare.com/workers-ai/platform/pricing/
- OpenRouter: 50 requests/day and 20 RPM without buying credits; read-only current-key metadata endpoint documents is_free_tier; free pricing, no paid fallback, no training/retention assurance must be checked per route. https://openrouter.ai/collections/free-models/ ; https://openrouter.ai/docs/api/api-reference/api-keys/get-current-key
- Gemini: project-specific actual rate limits and Pacific midnight resets; free content may be used to improve products. Public-only, not CRM or private formulations. https://ai.google.dev/gemini-api/docs/rate-limits ; https://ai.google.dev/gemini-api/docs/pricing
Account-specific Groq, OpenRouter and Gemini entitlements are not verified here. Cloudflare historical account evidence is not a current neuron measurement. No new keys, subscriptions, accounts or model calls. No automatic enabling.
## Rollout gates
1. Obtain authentic free-plan / usage evidence and provider-enforced hard stop; verify exact reset windows, current token/neuron consumption and rate limits including split limits. Require no parallel unmetered usage.
2. Reconcile old ledger and receipts, retain all old tables. Do not deploy the prototype or install test evidence on live storage. Existing OIDC scopes unchanged.
3. Enforce server-measured input/output bounds and verify provider accounting, zero-cost response and valid outputs. Account evidence verifier and real transports are still required; this branch tests only a transport interface using synthetic fixtures.
4. Keep confidential records local. New provider access requires separate privacy and account verification. No live queue scheduler yet; never replay uncertain in-flight calls. Use the same authoritative ledger; no quota splitting across accounts.
5. Only after isolated integration and real authenticated free-plan checks, consider guarded migration with rollback and no production writes.
