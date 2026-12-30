# ATOM AI — SCC Command Center

A separate integration candidate for the existing SCC development repository.

## Included
- Six specialist agent registrations, including separate Cement Sales and Chemical Intelligence profiles.
- Research profile and existing read-only software, data and auditor roles.
- A deterministic Ana Yönetici router. It classifies tasks without making model calls.
- Provider inventory with every account and quota marked `unverified` until current account evidence is checked.
- Stitch screen index and a native, dependency-free Command Center screen with floating mascot, chat drawer, agent selector, provider status, task list, development and audit views.

## Local checks
From the repository root:

```bash
node tools/atom-ai/test-router.cjs
node tools/atom-ai/test-ui-contract.cjs
```

These tests cover deterministic classification, rendering of six agents and eleven providers, mascot open/close, task queue insertion, and safe text rendering. They are contract tests, not a full browser/viewport test.

## Execution and safety state
This candidate does not make model or provider calls. Tasks shown in its local UI are classified and held in temporary browser memory only; they are not sent to the remote worker queue. The central MR3 candidate still has `MODEL_DISPATCH_APPROVED=false`, and the candidate catalog keeps `modelDispatchEnabled=false`. Paid fallback, CRM writes, Chemical Intelligence writes, merge, deployment and production writes remain disabled.

The provider list is an inventory, not a live health or quota claim. No connection or quota is described as verified until current account evidence and a task receipt are available.

## Stitch source
The source ZIP contains 16 HTML screen exports plus the mascot artwork. The large exports depend on an external Tailwind CDN and are not imported directly. The current native component candidate recreates the mascot launcher, small/expanded chat, specialist menu, provider status, task center and workspace sections without external CDN dependencies. Remaining Stitch screens remain indexed in `stitch-screen-index.json` for incremental parity work.

## Dashboard integration candidate

The Phase 4 overview and full workspace now load the floating Atom launcher. The map iframe intentionally does not mount a second launcher. The mascot artwork is the optimized Stitch source image, served as WebP. Expanding the drawer opens the full Atom Command Center under the same Phase 4 preview tree.

The embedded widget and standalone screen currently perform deterministic task classification only. The local task list is temporary browser memory; it does not persist to Notion or the central queue. No model/provider requests are made by the widget. The UI explicitly reports zero model calls and disabled worker execution. This is intentional while the central MR3 candidate retains `MODEL_DISPATCH_APPROVED=false`.

Additional checks:

```bash
node tools/atom-ai/test-dashboard-widget.cjs
node tools/atom-ai/test-ui-contract.cjs
node tools/atom-ai/test-provider-ui-parity.cjs
node tools/atom-ai/test-agent-capability-contract.cjs
node tools/atom-ai/test-task-lifecycle.cjs
```

These tests validate client interaction contracts, not production browser rendering, provider quota, authenticated worker execution, or deployment readiness.

## Shared deterministic routing\n\n`routing-core.js` is the single executable source for task classification in the Node router, full command center and dashboard widget. The former `routing-policy.json` retains only non-executable safety metadata; keyword rules are not duplicated. The same `satın alma` sales keyword is covered in the Node, full-screen UI and widget contract tests. The dashboard integration loads `phase4/atom/routing-core.js` before `atom-widget.js`. This is classification only; it does not enable queue persistence or worker dispatch.\n\n## Role registry compatibility

The original `tools/roles/manifest.json` remains the six-role base contract used by `tools/check_roles.py`. Atom-only specialists are registered separately in `role-manifest.json`; this avoids changing the base role validator. The Sales, Chemical Intelligence and Research profiles remain read-only and require the SCC memory documents before work.
Run the boundary regression with:

```bash
node tools/atom-ai/test-role-manifest.cjs
```

## Existing gateway acceptance

The exact historical worker receipts and current dispatch boundary are recorded in `gateway-evidence.json`. The authenticated central gateway has previously returned successful, one-call Cloudflare Workers AI receipts for the fixed Aider, Codex, Pullfrog and Auditor synthetic probes (GitHub Actions runs `46158493336` and `46165826798`, 28 Nov 2026). These are real gateway/model executions, but they are not customer, formulation, literature, or production code-edit tasks.

The 18 Dec 2026 passive Groq key readback (run `50369062854`) confirmed the secret binding on a passive Worker version only. Its receipt explicitly records zero provider calls, zero model calls, zero quota reservations and `dispatchAllowed:false`; the active gateway binding was not accepted. The separate provider metadata check (run `50351948208`) still returned `KEY_OR_FREE_ACCOUNT_UNVERIFIED`. The 13 Dec Cloudflare control-plane read found the native lease expired on 5 Dec; later product-lease readback on 18 Dec does not by itself prove a fresh native execution lease on 21 Dec.

The gateway currently supports only its generic `analyst`, `agent`, and `triage` role contracts, not six distinct SCC domain task schemas. Therefore the adapter remains fail-closed for all Atom agents. No new model call was made during this integration turn. Run:

```bash
node tools/atom-ai/test-gateway-evidence.cjs
node tools/atom-ai/test-gateway-gate.cjs
```

## Current lease and native OIDC boundary (21 Dec 2026)

The live runtime's Workers AI admission function consumes `SCC_CF_PLAN_LEASE` (or a still-valid `SCC_FREE_BUDGET_VALID_UNTIL`) together with `SCC_CF_AI_FREE_CONFIRMED`. A separate `SCC_PRODUCT_CF_PLAN_LEASE` is not a substitute for the runtime lease. The 18 Dec passive acceptance (run `50369062854`) checked the product lease and passive Groq binding only; its receipt explicitly denied dispatch and recorded zero model calls.

The deployed OIDC verifier is pinned to the private repository, exact owner/repository IDs, `push` event, hosted runner, `refs/heads/fix/scc-roadmap06-factory-contract-20261128`, and `.github/workflows/scc-central-native-pilot.yml`. An Atom candidate-branch JWT is deliberately not authorized by this grant. The candidate keeps its native worker jobs held. The fixed-branch native-pilot preflight still carries the expired 5 Dec 2026 lease/date and obsolete version UUIDs, so it cannot be considered a current acceptance.

A GET-only acceptance workflow has been prepared on this candidate to read the current Cloudflare account plan, active core/bridge versions, runtime lease binding and private route state, then test that the candidate branch is denied by the native OIDC scope. It makes no provider or model call and performs no deployment. No GitHub Actions run receipt has been observed from the candidate push, so the live account readback and the expected OIDC denial have not yet been executed. The runtime remains fail-closed.

## Current live acceptance (21 Dec 2026)

The read-only GitHub Actions run `50808143786` queried the actual Cloudflare account and active versions without invoking Workers AI or Groq. It found:
- Account usage model: `standard` (Cloudflare's Workers pricing documentation associates Standard with the Workers Paid plan).
- Subscriptions: `0`; payment methods: `0`. These counts do not change the Standard usage-model result.
- Runtime `SCC_CF_PLAN_LEASE`: expired/invalid; legacy budget date: missing/expired; product lease: expired/invalid.
- Core and bridge versions remain `92c619ce-3d4a-4b7e-ba11-c45f050f936d` and `8e9c7f4f-d706-450f-90d9-5227b521ac56`; required AI, ledger and bridge bindings are present and routes remain private.
- Groq secret metadata is present, but `SCC_GROQ_FREE_CONFIRMED=false`.

The same run minted a GitHub OIDC token from the Atom candidate branch and called only `GET /v1/native/aider/models`. The deployed worker returned HTTP 401 as expected because the grant is pinned to `refs/heads/fix/scc-roadmap06-factory-contract-20261128` and the `scc-central-native-pilot.yml` workflow. The candidate branch cannot impersonate that grant.

**Result:** current free-provider acceptance is blocked. No provider inference, quota reservation, worker deployment, merge or production write occurred. The execution gate remains closed for all six Atom agents.


## Provider discovery and live connectivity (21 Dec 2026)

GitHub Actions run `50810507592` completed read-only checks:
- OpenRouter public model catalogue: HTTP 200; 482 total models; 14 zero-priced free text/chat variants ending in `:free`. Sample IDs: `nvidia/nemotron-3.5-super-vl:free` and `prime-intellect/intellect-4:free`.
- Groq unauthenticated `GET /openai/v1/models`: HTTP 401. This confirms the API host is reachable, not that the existing key authenticates or that the account is Free.
- Active Worker secret metadata: Groq key present; OpenRouter, Gemini and FreeLLMAPI keys absent. Both Groq and OpenRouter free-confirmation flags are false.
- The candidate's direct-provider pool remains empty and the central dispatch gate remains false. No provider credentials were transmitted and no model request was made.

OpenRouter Free is the only provider found with an externally confirmed, no-credit-purchase $0 inference catalogue that is a plausible candidate for the existing gateway. Its free variants are limited to 20 RPM and 50 RPD when the account has not purchased credits. The existing gateway code has zero-price, no-fallback, deny-data-collection, ZDR and returned-cost checks, but the route is intentionally still disabled because there is no live OpenRouter API-key binding or account attestation.

Other findings:
- Groq offers an official Free tier, but this account's free flag remains false and the stored key was not used.
- Gemini has no active key binding and project free eligibility remains unverified.
- QwenCloud's free quota is Singapore-only and requires payment information to activate.
- Cerebras' $5 starter credit is a one-time 30-day promotion requiring a verified payment method.
- Hugging Face Free users have no included Inference Provider credits.
- Mistral's current Free mode does not include API usage.
- DeepSeek API is token-priced. EVREN has no verified free API endpoint in the connected gateway.

Useful offline safety regression:

```bash
node tools/atom-ai/test-provider-free-catalog.mjs
```

This acceptance deliberately does not add or enable a new provider route. The user-facing provider panel distinguishes public free-model availability from actual account connection and gateway permission.


## OpenRouter Free — staged, closed

A dedicated adapter is wired into the existing Cloudflare gateway candidate. `SCC_OPENROUTER_CANDIDATE_ONLY=true` makes that path exclusive: it cannot fall through to Groq, Workers AI or a generic provider pool. The candidate Wrangler template keeps `SCC_FREE_GATEWAY_ENABLED=false`, `SCC_OPENROUTER_FREE_CONFIRMED=false`, the API-key binding absent and the lease empty.

Before dispatch can be enabled:
1. A key must be present in the active core Worker secret binding; never paste it into chat or commit it.
2. Read-only `GET /api/v1/key` and `GET /api/v1/credits` must succeed; `total_credits=0` confirms no purchased credits.
3. The selected model must remain a text/chat model with prompt and completion pricing equal to zero.
4. A synthetic preflight receipt must record HTTP 200 and `usage.cost=0` while `max_price` is 0, `allow_fallbacks=false`, `data_collection=deny` and `zdr=true`.
5. A 24-hour lease must be bound to a SHA-256 fingerprint of that exact API key and the exact free model ID.

The existing quota ledger already has the `openrouter/free` bucket; its policy is stricter than OpenRouter's public cap (1 request/minute and 20/day). A missing lease, changed key, non-free model, missing/nonzero usage cost, provider error or exhausted quota fails closed. No other provider is tried.

Run `node tools/scc-gateway/cloudflare/openrouter-free.test.mjs` for the adapter contract. This test uses mock responses and makes no external inference call. The optional workflow key check is GET-only. The six specialist agents remain locked until later task-specific receipts and matching OIDC permission exist.

### Latest key readback

GitHub Actions run `50814112596` attempted only `GET /api/v1/key` and `GET /api/v1/credits` using the existing GitHub Actions secret. Both returned HTTP 401. The active Cloudflare core Worker also has no OpenRouter secret binding. The key value was not displayed or logged. No inference was sent; no zero-cost usage receipt exists, so dispatch remains closed.

### Latest live OpenRouter acceptance (21 Dec 2026)

GitHub Actions run `50814386558` passed the adapter and gateway contract tests. The candidate-branch OIDC scope check passed (the candidate remains denied by the pinned native worker grant). The provider metadata job found:
- Public catalogue: HTTP 200, 482 models, 14 zero-price free text/chat models.
- Existing GitHub Actions OpenRouter key readback: `GET /api/v1/key` returned 401; `GET /api/v1/credits` returned 401.
- Active Cloudflare core version readback: no OpenRouter secret binding, free-confirmation flag false, no key-bound lease, and candidate-only mode not present on the deployed version.
- No model inference was sent and no quota was reserved.

Therefore OpenRouter is prepared in the candidate source but not connected or dispatchable. Replace the invalid GitHub Actions secret only through the secure secret manager; do not paste a key into chat or commit it. The active Worker binding and a controlled zero-price receipt still require a separately approved acceptance before dispatch.

### Latest key and gateway readback

GitHub Actions run `50814885749` passed the adapter, gateway fail-closed, Atom UI and OIDC scope contracts. The same run made only metadata GET requests for OpenRouter: `GET /api/v1/key` returned HTTP 401 and `GET /api/v1/credits` returned HTTP 401. The current Cloudflare core still has no OpenRouter key binding, no free-confirmation flag, no lease and no selected model. No inference or quota reservation was made. The key value is not written into logs or source.

### Credential separation and Worker version boundary

The read-only workflow now checks the inference credential with `GET /api/v1/key` and a separate account-management credential with `GET /api/v1/credits`. The previous 401 on `/credits` was not a valid account-credit readback because the same inference key was reused; the separate management check is pending. The Cloudflare active core still has no OpenRouter secret. The documented `wrangler versions secret put` route stages an unpublished version only; activating the binding would require a later deployment, which remains prohibited. The one-shot real $0 inference preflight is manual-only and defaults to not approved.


## Task status semantics

A specialist classification is not execution or remote queueing. Unknown requests remain in Ana Yönetici review. Selecting a specialist profile does not grant runtime identity or permission. All stored tasks remain held with modelCalls=0, remoteQueued=false, dispatched=false and paidFallback=false.


## Shared local task ledger and evidence chain (31 Dec 2026)

Both Atom command-center screens and the floating Phase 4 dashboard widget now use the same IndexedDB database, `scc_atom_task_ledger`, through `task-ledger.js` (schema version 2). The Phase 4 command center loads the shared module from `tools/atom-ai`; the widget loads the same module relative to its own script URL. The task list is read from the ledger on initialization and after writes. A BroadcastChannel notification refreshes other open views in the same browser origin/profile; focus also triggers a readback. The two interfaces therefore see the same persisted records after reload and refresh each other when both remain open.

The ledger is append-only:
- A held task and its `task_recorded` event are written in one transaction.
- A Lore handoff and an `audit_review` record are stored in the `records` object store and each gets a corresponding event in the same transaction.
- Record writes require an existing taskId. Duplicate record IDs are rejected. There is no physical clear/delete action in either interface.
- IndexedDB unavailable, blocked upgrades or transaction failures are surfaced as save failures. No in-memory queue is presented as persisted.

The Lore record is currently a **local handoff record**, not a Notion write. Its source reference is the local task ID and the user-entered content is explicitly marked `unverified`; it does not invent external evidence. The paired audit record is a deterministic contract review, not a live independent AI agent review. It uses `reviewMode=contract_only`, `reviewerAgentId=audit_contract` and `independent=false`; the schema reserves `live_independent` for a real independent reviewer. It marks source integrity, free quota and runtime test evidence as blocked; it cannot authorize execution. Both records share the originating taskId.

This shared database is browser-local. It is not a cross-device/server queue, Notion synchronization, encrypted vault, backup or multi-user collaboration layer. The existing SCC Notion gateway role runtime is explicitly read-only and its preview OAuth callback is fail-closed; it cannot be repurposed as a writer. Automatic Notion/Lore synchronization therefore remains blocked until an explicitly authorized writer role and durable OAuth/write path are implemented and accepted. The local Lore handoff records remain visible and persistent within this browser ledger; they are not represented as Notion-saved. No model call, provider dispatch, quota reservation, paid fallback, merge or deployment is performed by this integration.

Regression coverage:
- `test-task-ledger.cjs`: held-only task and no-persistence failure contract.
- `test-task-contracts.cjs` and `test-task-lore-audit-contract.cjs`: specialist, Lore and audit schema contracts.
- `test-ui-contract.cjs` and `test-dashboard-widget.cjs`: command-center and widget behavior using a shared store.
- `test-shared-ledger-integration.cjs`: two ledger clients, reload, common taskId, Lore/audit records and ordered event chain.
