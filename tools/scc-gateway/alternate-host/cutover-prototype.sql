-- Prototype addendum for a disposable isolated project only.
-- The gate starts closed; no production/provider activity is authorized by this SQL.
CREATE TABLE scc_gateway_test.cutover (
 singleton boolean PRIMARY KEY DEFAULT true CHECK(singleton),
 active boolean NOT NULL DEFAULT false,
 source_frozen boolean NOT NULL DEFAULT false,
 counters_reconciled boolean NOT NULL DEFAULT false,
 CHECK(NOT active OR (source_frozen AND counters_reconciled))
);
INSERT INTO scc_gateway_test.cutover DEFAULT VALUES;
ALTER TABLE scc_gateway_test.cutover ENABLE ROW LEVEL SECURITY;
CREATE POLICY gateway_runtime_cutover_read ON scc_gateway_test.cutover FOR SELECT TO scc_gateway_test_runtime USING (true);
REVOKE ALL ON scc_gateway_test.cutover FROM PUBLIC;
GRANT SELECT ON scc_gateway_test.cutover TO scc_gateway_test_runtime;
CREATE FUNCTION scc_gateway_test.reserve_live(p_id text,p_provider text)
RETURNS TABLE(ok boolean,reason text,retry_at bigint)
LANGUAGE plpgsql SECURITY INVOKER SET search_path=pg_catalog,scc_gateway_test AS $$
BEGIN
 PERFORM pg_advisory_xact_lock(7541202601128);
 IF NOT EXISTS(SELECT 1 FROM scc_gateway_test.cutover WHERE singleton AND active AND source_frozen AND counters_reconciled) THEN
  RETURN QUERY SELECT false,'cutover_required'::text,0::bigint; RETURN;
 END IF;
 -- Use database time, never client-provided time.
 RETURN QUERY SELECT * FROM scc_gateway_test.reserve(p_id,p_provider,(extract(epoch FROM clock_timestamp())*1000)::bigint);
END $$;
REVOKE ALL ON FUNCTION scc_gateway_test.reserve_live(text,text) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION scc_gateway_test.reserve_live(text,text) TO scc_gateway_test_runtime;
