\set ON_ERROR_STOP on
SET ROLE scc_gateway_test_runtime;
DO $$
DECLARE r record; n bigint;
BEGIN
 SELECT count(*) INTO n FROM scc_gateway_test.requests;
 SELECT * INTO r FROM scc_gateway_test.reserve_live(repeat('f',32),'groq');
 IF r.ok OR r.reason<>'cutover_required' THEN RAISE EXCEPTION 'gate open'; END IF;
 IF (SELECT count(*) FROM scc_gateway_test.requests)<>n THEN RAISE EXCEPTION 'unexpected claim'; END IF;
 IF has_table_privilege(current_user,'scc_gateway_test.cutover','UPDATE') THEN RAISE EXCEPTION 'runtime can activate gate'; END IF;
END $$;
RESET ROLE;
SELECT 'SCC_ALTERNATE_CUTOVER_DEFAULT_DENY_PASS';
