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

These tests cover deterministic classification, rendering of six agents and seven providers, mascot open/close, task queue insertion, and safe text rendering. They are contract tests, not a full browser/viewport test.

## Execution and safety state
This candidate does not make model or provider calls. Tasks shown in its local UI are classified and queued in browser memory only; they are not sent to the remote worker queue. The central MR3 candidate still has `MODEL_DISPATCH_APPROVED=false`, and the candidate catalog keeps `modelDispatchEnabled=false`. Paid fallback, CRM writes, Chemical Intelligence writes, merge, deployment and production writes remain disabled.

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
```

These tests validate client interaction contracts, not production browser rendering, provider quota, authenticated worker execution, or deployment readiness.

## Role registry compatibility

The original `tools/roles/manifest.json` remains the six-role base contract used by `tools/check_roles.py`. Atom-only specialists are registered separately in `role-manifest.json`; this avoids changing the base role validator. The Sales, Chemical Intelligence and Research profiles remain read-only and require the SCC memory documents before work.
Run the boundary regression with:

```bash
node tools/atom-ai/test-role-manifest.cjs
```
