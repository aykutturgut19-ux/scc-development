-- #59 result sink candidate. Disposable test only; no live migration or role grants.
BEGIN;
CREATE TABLE issue59_lease_pilot.result_roles (
 fence bigint PRIMARY KEY REFERENCES issue59_lease_pilot.task_claims(fence),
 role text NOT NULL CHECK(role IN ('aider','codex','pullfrog','ai-auditor'))
);
CREATE TABLE issue59_lease_pilot.result_payloads (
 task_id text NOT NULL, revision text NOT NULL, fence bigint NOT NULL UNIQUE REFERENCES issue59_lease_pilot.result_roles(fence),
 payload bytea NOT NULL CHECK(octet_length(payload) BETWEEN 1 AND 4096),
 PRIMARY KEY(task_id,revision), FOREIGN KEY(task_id,revision) REFERENCES issue59_lease_pilot.task_receipts(task_id,revision)
);
ALTER TABLE issue59_lease_pilot.result_roles ENABLE ROW LEVEL SECURITY;
ALTER TABLE issue59_lease_pilot.result_roles FORCE ROW LEVEL SECURITY;
ALTER TABLE issue59_lease_pilot.result_payloads ENABLE ROW LEVEL SECURITY;
ALTER TABLE issue59_lease_pilot.result_payloads FORCE ROW LEVEL SECURITY;
REVOKE ALL ON issue59_lease_pilot.result_roles,issue59_lease_pilot.result_payloads FROM PUBLIC,anon,authenticated,service_role;
CREATE FUNCTION issue59_lease_pilot.acquire_result_task(p_owner uuid,p_ttl integer,p_task text,p_revision text,p_role text) RETURNS bigint
LANGUAGE plpgsql SECURITY INVOKER SET search_path='' AS $$
DECLARE v bigint;
BEGIN
 IF p_role IS NULL OR p_role NOT IN ('aider','codex','pullfrog','ai-auditor') THEN RETURN NULL; END IF;
 v:=issue59_lease_pilot.acquire_task(p_owner,p_ttl,p_task,p_revision);
 IF v IS NULL THEN RETURN NULL; END IF;
 INSERT INTO issue59_lease_pilot.result_roles VALUES(v,p_role);
 RETURN v;
END; $$;
CREATE FUNCTION issue59_lease_pilot.commit_result_task(p_owner uuid,p_fence bigint,p_task text,p_revision text,p_role text,p_payload bytea) RETURNS boolean
LANGUAGE plpgsql SECURITY INVOKER SET search_path='' AS $$
BEGIN
 IF p_payload IS NULL OR octet_length(p_payload) NOT BETWEEN 1 AND 4096 OR p_role IS NULL OR NOT EXISTS(SELECT 1 FROM issue59_lease_pilot.result_roles WHERE fence=p_fence AND role=p_role) THEN RETURN false; END IF;
 IF NOT issue59_lease_pilot.commit_task(p_owner,p_fence,p_task,p_revision,encode(sha256(p_payload),'hex')) THEN RETURN false; END IF;
 -- The actual bounded bytes and the digest receipt commit in the SAME transaction.
 INSERT INTO issue59_lease_pilot.result_payloads VALUES(p_task,p_revision,p_fence,p_payload);
 RETURN true;
END; $$;
REVOKE ALL ON FUNCTION issue59_lease_pilot.acquire_result_task(uuid,integer,text,text,text),issue59_lease_pilot.commit_result_task(uuid,bigint,text,text,text,bytea) FROM PUBLIC,anon,authenticated,service_role;
COMMIT;
