#!/usr/bin/env bash
set -euo pipefail
# Disposable local PostgreSQL; no Supabase/production credentials, no TCP listener.
root="$(mktemp -d)"
logs="$(mktemp -d)"
pgbin="$(pg_config --bindir)"
sudo chown postgres:postgres "$root"
cleanup(){ sudo -u postgres "$pgbin/pg_ctl" -D "$root/data" -m immediate stop >/dev/null 2>&1 || true; sudo rm -rf "$root"; rm -rf "$logs"; }
trap cleanup EXIT
sudo -u postgres "$pgbin/initdb" -D "$root/data" -A trust --no-locale >/dev/null
sudo -u postgres "$pgbin/pg_ctl" -D "$root/data" -l "$root/server.log" -o "-c listen_addresses='' -k $root" -w start >/dev/null
export PGHOST="$root" PGUSER=postgres PGDATABASE=postgres
p(){ sudo -u postgres env PGHOST="$PGHOST" PGUSER=postgres PGDATABASE=postgres "$pgbin/psql" -X -qAt -v ON_ERROR_STOP=1 "$@"; }
p -c 'CREATE ROLE anon; CREATE ROLE authenticated; CREATE ROLE service_role;'
p < tools/ecosystem/mcp/issue59-distributed-lease-pilot.sql
p < tools/ecosystem/mcp/issue59-fenced-task-commit.sql
a=11111111-1111-4111-8111-111111111111
b=22222222-2222-4222-8222-222222222222
rev="$(printf 'a%.0s' {1..40})"
dig="$(printf 'b%.0s' {1..64})"
# A holds the row lock until commit. Observe B actually blocked on a PG lock.
p -c "SET application_name='issue59-a'" -c 'BEGIN' -c "SELECT issue59_lease_pilot.acquire_task('$a',10,'overlap-task','$rev')" -c 'SELECT pg_sleep(4)' -c 'COMMIT' >"$logs/a.out" &
pa=$!
locked=0
for _ in {1..30}; do
 if [[ "$(p -c "SELECT count(*) FROM pg_stat_activity WHERE application_name='issue59-a' AND wait_event='PgSleep'")" == 1 ]]; then locked=1; break; fi
 sleep .1
done
[[ "$locked" == 1 ]] || { echo "ISSUE59_OVERLAP_FAIL owner_not_sleeping"; exit 1; }
echo "ISSUE59_OVERLAP_OBS owner_holds_transaction"
p -c "SET application_name='issue59-b'" -c "SELECT coalesce(issue59_lease_pilot.acquire_task('$b',10,'overlap-task','$rev')::text,'denied')" >"$logs/b.out" &
pb=$!
blocked=0
for _ in {1..25}; do
 if [[ "$(p -c "SELECT count(*) FROM pg_stat_activity WHERE application_name='issue59-b' AND wait_event_type='Lock' AND cardinality(pg_blocking_pids(pid))>0")" == 1 ]]; then blocked=1; break; fi
 sleep .1
done
[[ "$blocked" == 1 ]] || { echo "ISSUE59_OVERLAP_FAIL contender_lock_not_observed"; exit 1; }
echo "ISSUE59_OVERLAP_OBS contender_waiting_on_lock"
wait "$pa"; wait "$pb"
grep -qx '1' "$logs/a.out" || { echo "ISSUE59_OVERLAP_FAIL owner_fence_output"; exit 1; }
grep -qx 'denied' "$logs/b.out" || { echo "ISSUE59_OVERLAP_FAIL contender_denial_output"; exit 1; }
echo 'ISSUE59_OVERLAP_PASS actual_lock_wait_and_single_owner'
# Actual expiry, not an UPDATE or a simulated clock.
sleep 7
[[ "$(p -c "SELECT issue59_lease_pilot.acquire_task('$b',10,'overlap-task','$rev')")" == 2 ]]
[[ "$(p -c "SELECT issue59_lease_pilot.commit_task('$a',1,'overlap-task','$rev','$dig')")" == f ]]
[[ "$(p -c "SELECT issue59_lease_pilot.commit_task('$b',2,'overlap-task','$rev','$dig')")" == t ]]
[[ "$(p -c "SELECT count(*) FROM issue59_lease_pilot.task_receipts WHERE task_id='overlap-task' AND revision='$rev' AND fence=2 AND result_digest='$dig'")" == 1 ]]
[[ "$(p -c "SELECT coalesce(issue59_lease_pilot.acquire_task('$a',10,'overlap-task','$rev')::text,'denied')")" == denied ]]
echo 'ISSUE59_OVERLAP_PASS actual_expiry_takeover_stale_commit_denied_exactly_one_receipt'
[[ "$(p -c "SELECT count(*) FROM issue59_lease_pilot.queue_lease WHERE owner_id IS NULL AND fence=2 AND last_completed_fence=2")" == 1 ]]
[[ "$(p -c "SELECT count(*) FROM pg_roles WHERE rolname IN ('anon','authenticated','service_role') AND has_schema_privilege(oid,'issue59_lease_pilot','USAGE')")" == 0 ]]
echo 'ISSUE59_OVERLAP_PASS private_idle_final_state'
echo 'ISSUE59_OVERLAP_ALL_PASS 3 new isolated PostgreSQL contracts; no external sink or live queue'
