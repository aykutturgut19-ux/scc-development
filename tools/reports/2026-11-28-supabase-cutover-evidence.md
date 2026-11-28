# CCI-AI-Gateway cutover evidence — 2026-11-28
- Target Supabase project tpktrawfnsrstkamcjtr remains ACTIVE_HEALTHY, organization Free. Existing CCI-Database untouched.
- Protected Vercel diagnostic dpl_BAZZkzP8UDMMnVSUnNr3hAvKEAid: analyst and agent each HTTP 200 from diagnostic, downstream HTTP 503 alternate_host_cutover_required; verified true, databaseVerified true, modelCalls 0, cutoverActive false, holdPreserved true. Not a live dashboard UI or native client inference test.
- GitHub run 46165247477: Cloudflare exact namespace count 1; object listing HTTP 200, first page count 1 and stored 1, pagination true. No SQL rows read. Account usage standard, subscriptions 0. No host freeze or old deployment changes. No claim of complete enumeration.
- Groq authenticated model catalog HTTP 200, expected model listed, earlier free flag true, billingAttested false. OpenRouter account key API HTTP 200, free tier true; prior privacy-filtered inference still unavailable. OVH hold through 2027-01-01 00:00:00.680 UTC preserved.
- New private source_snapshots table and owner-only archive_snapshot(jsonb,timestamptz) deployed only in target. RLS enabled, no API role SELECT/EXECUTE, no policy intentionally denies access by default; security advisor INFO rls_enabled_no_policy expected (https://supabase.com/docs/guides/database/database-linter?lint=0008_rls_enabled_no_policy). Rollback test: JSON round-trip and fingerprint dedup pass; extra field rejected; 0 real snapshots. This is archival, not completed reconciliation.
- Before any real read/export, verify zero-cost Cloudflare plan and access (Data Studio queries may incur usage billing). Verify production dependencies, stop new old-host reservations and drain in-flight requests, obtain an authenticated consistent snapshot. Do not reset or fabricate counters. Archive raw validated rows privately, compare counts/hash, reconcile current and historical requests/receipts and provider blocks, then verify exclusive cutover. No activation today.
- Source Data Studio read-only SQL, only after fee safety and source freeze:
```sql
SELECT json_object(
 'quota',json((SELECT json_group_array(json_object('provider',provider,'day',day,'minute',minute,'daily',daily,'perMinute',perMinute,'blockedUntil',blockedUntil)) FROM (SELECT * FROM quota ORDER BY provider))),
 'requests',json((SELECT json_group_array(json_object('id',id,'expires',expires)) FROM (SELECT * FROM requests ORDER BY id))),
 'native_receipts',json((SELECT json_group_array(json_object('id',id,'worker',worker,'status',status,'modelCalls',modelCalls,'expires',expires,'provider',provider)) FROM (SELECT * FROM native_receipts ORDER BY id)))
) AS snapshot;
```
- No source records exported, no provider generation calls, no production writes. Production dpl_FyhzXKgSCCk9TS6R5DK6pXJCU2nb and main Preview dpl_GXUDZCuHECLUmKAG7XpJj8RUoHZm both unchanged READY.
