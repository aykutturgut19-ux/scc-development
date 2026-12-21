# OpenRouter Free — credential rotation and no-deploy Worker binding

This procedure keeps credentials out of chat, source files, issues, pull requests and logs.

## 1. Replace the rejected inference key

The current GitHub Actions secret `SCC_OPENROUTER_API_KEY` returned HTTP 401 from OpenRouter's `GET /api/v1/key`. Replace it with a newly created OpenRouter inference API key. The accepted format is exactly `sk-or-v1-` plus 64 lowercase hexadecimal characters.

In GitHub repository Settings → Secrets and variables → Actions, replace:

- `SCC_OPENROUTER_API_KEY` — inference-only key. This is the only OpenRouter credential intended for the Worker.

Do not paste the key into a chat, issue, commit, terminal command argument, or workflow log.

## 2. Add the separate credits-read credential

The account-credit endpoint `GET /api/v1/credits` requires a management API key or an owner/admin-created personal key. A normal inference key is not sufficient. The workflow therefore uses a separate Actions secret:

- `SCC_OPENROUTER_MANAGEMENT_KEY` — account/management credential used only for the read-only credits GET in GitHub Actions. It is never passed to Cloudflare and never bound to a Worker.

The read-only workflow reports only HTTP status and booleans. It does not print the key or raw API response. The account must return `total_credits=0` before the strict no-purchased-credits gate can pass.

## 3. Stage the Worker secret in an unpublished version

The active Cloudflare core Worker is `scc-private-free-gateway-test`. Its current deployed version does not contain `SCC_OPENROUTER_API_KEY`.

Cloudflare documents `wrangler versions secret put` as creating a new Worker version without deploying it. From the existing SCC repository workspace, the command is:

```bash
npx wrangler versions secret put SCC_OPENROUTER_API_KEY --name scc-private-free-gateway-test --config tools/scc-gateway/cloudflare/wrangler.toml
```

Enter the inference key only in the CLI's hidden prompt. This stages a version; it does **not** make the binding available to the currently deployed version. Do not use `wrangler secret put` (it deploys immediately), and do not run `wrangler versions deploy`.

The present request forbids deployment, so the active Worker binding remains absent until a separately approved deployment of the staged version. The Cloudflare API also creates a new version when a script secret is changed; deployment is the separate traffic-switch step.

## 4. Acceptance gates remain closed

The candidate requires all of the following before dispatch:
- Inference key `GET /api/v1/key` returns 200 and valid metadata.
- Management key `GET /api/v1/credits` returns 200 and `total_credits=0`.
- Active Worker version metadata confirms its inference-key secret binding.
- The selected model remains a text/chat `:free` model with prompt and completion price 0.
- A controlled, separately approved preflight returns `usage.cost=0` with price caps 0, fallbacks disabled, data collection denied and ZDR enabled.
- A 24-hour lease is bound to the exact key fingerprint and model ID.

No gate is opened by merely adding a GitHub secret or staging an unpublished Worker version. The six specialist agents remain disabled. No deployment or merge is part of this procedure.

## One-shot $0 receipt (manual only)

The existing read-only acceptance does not call a model. A separate `workflow_dispatch` job is prepared with `approve_zero_cost_probe=false` by default. Only a manual run with that input set to `true` can send exactly one OpenRouter inference request. Before the request it requires a valid inference-key `GET /api/v1/key`, a management-key `GET /api/v1/credits` with `total_credits=0`, and the selected public model's prompt/completion pricing still equal to zero. The request sends `max_price.prompt=0`, `max_price.completion=0`, `allow_fallbacks=false`, `data_collection=deny`, and `zdr=true`; it has no retry or alternate provider. If response `usage.cost` is absent or nonzero, no receipt is accepted. The job never enables dispatch or changes a lease.
