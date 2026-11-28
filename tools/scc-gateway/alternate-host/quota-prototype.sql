-- Isolated alternate-host prototype only. DO NOT apply to the existing CRM project.
-- Runtime role uses direct DB connection in a separate project. Never expose via Data API.
CREATE SCHEMA scc_gateway_test;
REVOKE ALL ON SCHEMA scc_gateway_test FROM PUBLIC;
CREATE ROLE scc_gateway_test_runtime NOLOGIN NOSUPERUSER NOCREATEDB NOCREATEROLE NOINHERIT;
GRANT USAGE ON SCHEMA scc_gateway_test TO scc_gateway_test_runtime;
CREATE TABLE scc_gateway_test.quota (
 provider text PRIMARY KEY CHECK(provider IN ('groq','cloudflare/ai','openrouter/free','ovhcloud/test')),
 day bigint NOT NULL, daily integer NOT NULL CHECK(daily BETWEEN 0 AND 20),
 minute bigint NOT NULL, per_minute integer NOT NULL CHECK(per_minute BETWEEN 0 AND 1),
 blocked_until bigint NOT NULL DEFAULT 0
);
CREATE TABLE scc_gateway_test.requests (
 id text PRIMARY KEY CHECK(id ~ '^[a-f0-9]{32}$'),
 expires bigint NOT NULL
);
ALTER TABLE scc_gateway_test.quota ENABLE ROW LEVEL SECURITY;
ALTER TABLE scc_gateway_test.requests ENABLE ROW LEVEL SECURITY;
CREATE POLICY gateway_runtime_quota ON scc_gateway_test.quota TO scc_gateway_test_runtime USING (true) WITH CHECK (true);
CREATE POLICY gateway_runtime_requests ON scc_gateway_test.requests TO scc_gateway_test_runtime USING (true) WITH CHECK (true);
REVOKE ALL ON ALL TABLES IN SCHEMA scc_gateway_test FROM PUBLIC;
GRANT SELECT,INSERT,UPDATE ON scc_gateway_test.quota TO scc_gateway_test_runtime;
GRANT SELECT,INSERT,DELETE ON scc_gateway_test.requests TO scc_gateway_test_runtime;
-- One provider pool. Lock all claims so request cap and dedup cannot race.
-- p_now is for reproducible offline contract only; the deployed wrapper MUST supply server time.
CREATE FUNCTION scc_gateway_test.reserve(p_id text,p_provider text,p_now bigint)
RETURNS TABLE(ok boolean,reason text,retry_at bigint)
LANGUAGE plpgsql SECURITY INVOKER SET search_path=pg_catalog,scc_gateway_test AS $$
DECLARE q scc_gateway_test.quota%ROWTYPE; d bigint; m bigint; interval_ms bigint;
BEGIN
 IF p_id IS NULL OR p_id !~ '^[a-f0-9]{32}$' OR p_provider IS NULL OR p_provider NOT IN ('groq','cloudflare/ai','openrouter/free','ovhcloud/test') OR p_now IS NULL OR p_now<=0 THEN
  RETURN QUERY SELECT false,'invalid_scope'::text,0::bigint; RETURN;
 END IF;
 PERFORM pg_advisory_xact_lock(7541202601128);
 DELETE FROM scc_gateway_test.requests WHERE expires<=p_now;
 IF EXISTS(SELECT 1 FROM scc_gateway_test.requests WHERE id=p_id) THEN RETURN QUERY SELECT false,'duplicate'::text,0::bigint; RETURN; END IF;
 IF (SELECT count(*) FROM scc_gateway_test.requests)>=128 THEN RETURN QUERY SELECT false,'request_cap'::text,0::bigint; RETURN; END IF;
 INSERT INTO scc_gateway_test.requests VALUES(p_id,p_now+86400000);
 d=p_now/86400000;m=p_now/60000;
 INSERT INTO scc_gateway_test.quota VALUES(p_provider,d,0,m,0,0) ON CONFLICT DO NOTHING;
 SELECT * INTO q FROM scc_gateway_test.quota WHERE provider=p_provider FOR UPDATE;
 IF q.blocked_until>p_now THEN RETURN QUERY SELECT false,'cooldown'::text,q.blocked_until; RETURN; END IF;
 IF q.day<>d THEN q.daily=0; END IF;
 IF q.minute<>m THEN q.per_minute=0; END IF;
 IF q.daily>=20 THEN RETURN QUERY SELECT false,'daily'::text,(d+1)*86400000; RETURN; END IF;
 IF q.per_minute>=1 THEN RETURN QUERY SELECT false,'minute'::text,(m+1)*60000; RETURN; END IF;
 interval_ms=CASE WHEN p_provider='ovhcloud/test' THEN 65000 ELSE 0 END;
 UPDATE scc_gateway_test.quota SET day=d,daily=q.daily+1,minute=m,per_minute=q.per_minute+1,blocked_until=greatest(q.blocked_until,p_now+interval_ms) WHERE provider=p_provider;
 RETURN QUERY SELECT true,'reserved'::text,0::bigint;
END $$;
REVOKE ALL ON FUNCTION scc_gateway_test.reserve(text,text,bigint) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION scc_gateway_test.reserve(text,text,bigint) TO scc_gateway_test_runtime;
