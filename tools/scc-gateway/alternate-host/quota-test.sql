\set ON_ERROR_STOP on
-- Test-only anonymous identity; this role must have no access.
CREATE ROLE scc_gateway_test_untrusted NOLOGIN;
DO $$ BEGIN
 IF has_schema_privilege('scc_gateway_test_untrusted','scc_gateway_test','USAGE') OR has_function_privilege('scc_gateway_test_untrusted','scc_gateway_test.reserve(text,text,bigint)','EXECUTE') OR has_table_privilege('scc_gateway_test_untrusted','scc_gateway_test.quota','SELECT') THEN RAISE EXCEPTION 'unexpected privilege'; END IF;
END $$;
SET ROLE scc_gateway_test_runtime;
DO $$
DECLARE r record; t bigint:=1795824059000;
BEGIN
 SELECT * INTO r FROM scc_gateway_test.reserve(repeat('a',32),'ovhcloud/test',t); IF NOT r.ok THEN RAISE EXCEPTION 'first'; END IF;
 SELECT * INTO r FROM scc_gateway_test.reserve(repeat('a',32),'ovhcloud/test',t); IF r.ok OR r.reason<>'duplicate' THEN RAISE EXCEPTION 'dedup'; END IF;
 SELECT * INTO r FROM scc_gateway_test.reserve(repeat('b',32),'ovhcloud/test',t+2000); IF r.ok OR r.reason<>'cooldown' OR r.retry_at<>t+65000 THEN RAISE EXCEPTION 'minute crossover'; END IF;
 SELECT * INTO r FROM scc_gateway_test.reserve(repeat('c',32),'ovhcloud/test',t+65000); IF NOT r.ok THEN RAISE EXCEPTION 'resume'; END IF;
 SELECT * INTO r FROM scc_gateway_test.reserve(repeat('d',32),'groq',t); IF NOT r.ok THEN RAISE EXCEPTION 'provider independence'; END IF;
 SELECT * INTO r FROM scc_gateway_test.reserve(repeat('e',32),'paid/unknown',t); IF r.ok OR r.reason<>'invalid_scope' THEN RAISE EXCEPTION 'allowlist'; END IF;
 IF (SELECT daily FROM scc_gateway_test.quota WHERE provider='ovhcloud/test')<>2 THEN RAISE EXCEPTION 'wrong count'; END IF;
END $$;
RESET ROLE;
SELECT 'SCC_ALTERNATE_PG_PRIVATE_ATOMIC_QUOTA_PASS';
