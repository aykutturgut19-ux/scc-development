# #59 Independent archive key and distributed lease handover

## Key provisioning (owner only)
The current connector has no write access to GitHub Actions Secrets, and no credential has been generated in this conversation. Do not reuse the Supabase synthetic test key. Do not paste a key into ChatGPT, Git, an issue, a variable, or a command argument.

On a trusted terminal where the owner's GitHub CLI is authenticated, first check secret metadata only:
```sh
gh secret list --repo aykutturgut19-ux/scc-development
```
If SCC_CBM_ARCHIVE_KEY_V1 does not already exist, generate an independent 256-bit key and send it directly to GitHub's encrypted secret store:
```sh
set -o pipefail
openssl rand -hex 32 | tr -d '\n' | gh secret set SCC_CBM_ARCHIVE_KEY_V1 --repo aykutturgut19-ux/scc-development
```
Do not overwrite an existing key. GitHub CLI encrypts locally before transmission. Check metadata again without retrieving or displaying the value. If the CLI lacks permission, stop; the owner must authorize the necessary repository permission. No personal token is to be sent through chat. Repository-level secrets are accessible to authorized workflows; before use, audit write access, all workflow references, branch protections and applicable repository/environment restrictions. No new private-index job is authorized by this instruction alone.

## Permanent service deployment gate (not enabled)
- Keep Storage private; the broker must return ciphertext only. Independent key is supplied to a pinned trusted runner, never Supabase or worker subprocesses. No model calls.
- Bind archive to exact reviewed source snapshot, revision, key ID and authenticated metadata; make a new independently encrypted archive, never overwrite the previous pilot.
- Use short-lived object-specific OIDC access grants and enforce single-use, byte limits, expiry, allowed caller workflow SHA and explicit revocation.
- Do not give workers service_role credentials. No real private source index before reviewed allowlist, key recovery/rotation and billing acceptance.
- Admin-only SQL lease pilot does not yet authorize workers. Enforce fencing on each state write in a single transaction and reject stale claims at every external side-effect boundary. Expiry alone cannot prevent an old process running after takeover; do not permit live publish until sink-side fencing/idempotency is proven.
- No extra scheduler. The existing central queue remains sole authority; no second dispatcher or additional paid capacity.

## Design ownership
Existing accepted dashboard reference remains locked. Hallmark v2.0.0 is used here only for a new isolated operations evidence page. Taste / Impeccable / Awesome DESIGN.md keep the existing exclusive profiles. Playwright is QA, not a second design author. The page is a dated evidence snapshot, not live monitoring, and contains no customer data. No Together AI, external assets or public deployment.
