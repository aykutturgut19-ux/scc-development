-- Applied only to CCI-AI-Gateway (tpktrawfnsrstkamcjtr).
GRANT USAGE ON SCHEMA scc_gateway_test TO service_role;
GRANT SELECT(singleton,active,source_frozen,counters_reconciled) ON scc_gateway_test.cutover TO service_role;
GRANT SELECT(provider,blocked_until) ON scc_gateway_test.quota TO service_role;
CREATE FUNCTION public.scc_gateway_pilot_status()
RETURNS jsonb
LANGUAGE sql STABLE SECURITY INVOKER SET search_path=pg_catalog,scc_gateway_test AS $$
 SELECT jsonb_build_object('active',c.active,'sourceFrozen',c.source_frozen,'countersReconciled',c.counters_reconciled,'ovhHoldUntil',COALESCE((SELECT q.blocked_until FROM scc_gateway_test.quota q WHERE q.provider='ovhcloud/test'),0))
 FROM scc_gateway_test.cutover c WHERE c.singleton
$$;
REVOKE ALL ON FUNCTION public.scc_gateway_pilot_status() FROM PUBLIC,anon,authenticated;
GRANT EXECUTE ON FUNCTION public.scc_gateway_pilot_status() TO service_role;
