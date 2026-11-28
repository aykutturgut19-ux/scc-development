# SCC private free model infrastructure — 2026-11-28

## Confirmed evidence
- Existing protected preview deployment dpl_9ipj7JayLSkymfqfy7k1G7TwkSpd is unchanged. Groq key missing from master dashboard Preview; preview-only model, free confirmation and expiry (2026-11-30) prepared. Do not copy production secrets or expose credentials.
- Real anonymous Groq response: GitHub Actions 46140426057. Shared worker eligibility and 429 failover contracts: 46140741072. Native Aider, Codex, Pullfrog execution integration remains open.
- All production deployment and access-control settings remain unchanged.

## Hosting decisions
- Upstream FreeLLMAPI uses a long-lived Node server and SQLite volume, with an encryption key outside the database: https://github.com/tashfeenahmed/freellmapi/blob/main/docs/en/deployment/01-docker.md
- Upstream is intended for personal experiments, not production: https://github.com/tashfeenahmed/freellmapi
- OCI Always Free VM is a candidate for an isolated experimental full installation, subject to home-region availability, card verification and idle reclamation: https://docs.oracle.com/en-us/iaas/Content/FreeTier/freetier_topic-Always_Free_Resources.htm and https://www.oracle.com/cloud/free/faq/
- Google Cloud e2-micro requires a billing account and eligible US region; not chosen for a strict no-cost-risk setup: https://docs.cloud.google.com/free/docs/free-cloud-features
- Render and Koyeb free instances sleep; Render free persistent disks unavailable: https://render.com/docs/free and https://www.koyeb.com/docs/run-and-scale/scale-to-zero
- Preferred custom central API pilot: Cloudflare Workers Free + SQLite-backed Durable Objects. Requests are on demand; no continuously running Docker container. Containers require a paid plan. Free quota limits apply. https://developers.cloudflare.com/workers/platform/limits/ and https://developers.cloudflare.com/durable-objects/platform/pricing/ and https://developers.cloudflare.com/containers/
- Vercel Hobby is personal/non-commercial only. Keep preview as isolated evaluation; verify permitted commercial hosting before live business migration, do not silently change production or buy a plan: https://vercel.com/legal/terms
- Groq limits apply across account/project. Do not create accounts or cycle keys to bypass rate limits. https://console.groq.com/docs/legal/ai-policy and https://console.groq.com/docs/projects

## Central API acceptance gate
1. Verify account free tier, provider terms and no paid fallback; separate preview/test from business production.
2. Cloudflare account/authorized scoped deployment access required; no connector or deployment verified. Implement narrow signed/authenticated calls, per-role permissions, allowlisted anonymous payloads, secret bindings and atomic quota reservation with Durable Object SQLite. Never store prompts, customer data, raw research or keys in quota records; only provider/operation/count/cooldown metadata. No public admin interface.
3. One authoritative quota ledger per provider account. If FreeLLMAPI includes Groq/OpenRouter, do not count those quotas again as independent direct routes; verify disjoint routes or use a single authoritative path. Reject unknown model profile and auto-included models. Profile auto:scc-free is a named-chain target to configure and verify, not an existing live service.
4. Verify expiry, 429/Retry-After, 401/403 denial, duplicate requests, atomic concurrency, authenticated preview, independent worker regression, and no production writes. Fail closed for non-confirmed plans. Local rules continue during quota exhaustion, not represented as external AI.
5. Actual cloud host and actual Vercel Groq response still pending. No paid upgrades, shared links, billing credentials, fake keepalive traffic or publicly accessible keys.
