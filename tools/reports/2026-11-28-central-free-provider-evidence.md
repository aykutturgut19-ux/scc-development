# Central free model gateway evidence — 2026-11-28

Scope: private pilot only; no production deployment, no customer data to inference providers.

## Live verification
- Gateway deployment and regression tests: https://github.com/aykutturgut19-ux/scc-development/actions/runs/46158402156
- Native run: https://github.com/aykutturgut19-ux/scc-development/actions/runs/46158493336
- Aider 15:12:08 UTC, Codex 15:13:04, Pullfrog 15:14:35, Auditor 15:15:03: actual SDK/client fixture success, OIDC, HTTP 200, independent durable receipt provider cloudflare/ai, modelCalls=1 for each.
- Dashboard API isolated Preview, same project: analyst 15:54:56 UTC HTTP 200 cloudflare/ai, 1 model call; agent at same instant HTTP 429, 0 calls, Retry-After 4 seconds; agent 15:55:06 HTTP 200 cloudflare/ai, 1 model call.
- These are scoped anonymous fixtures, not proof of arbitrary production workflow or full dashboard UI interaction.

## Independent third provider gate
- https://github.com/aykutturgut19-ux/scc-development/actions/runs/46162397731: confirmed OpenRouter free account; exact endpoint-level zero-price and ZDR filter returned 0; no inference attempted on this run. Previously catalog-level free model attempts returned HTTP 404.
- Candidate scoped secrets SCC_DEV_SAMBANOVA_API_KEY, SCC_DEV_MISTRAL_API_KEY, SCC_DEV_COHERE_API_KEY and SCC_DEV_GEMINI_API_KEY absent under those names in the GitHub test; no credentials exposed.
- SambaNova official plan page requires purchasing credits to start, contradictory to free rate-limit documentation. Do not enable before account-level no-charge evidence.
- Vercel live catalog 2026-11-28: nvidia/nemotron-3.5-lightning-free and reflection/beam-free have zero input/output prices but both endpoints report has_zdr=false and has_no_training=false. Do not enable under current privacy constraints.
- Gemini free pricing allows model improvement use; Cohere trial vs production terms differ; NVIDIA hosted development access is not a permanent commercial production license.
- Existing independent providers remain Groq and Cloudflare Workers AI. No third provider claimed active. Preserve OIDC, fixed anonymous fixture scope, strict endpoint allowlist, persistent account quota, no paid fallback. A third route requires account eligibility, zero cost including all request charges, approved privacy policy, actual constrained response, and shared SQLite proof before enabling.
- Existing free-budget approval is dated through 2026-11-30; renew only with verified free status rather than silently bypassing the date gate.
