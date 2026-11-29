-- #59 admin-only pilot: bind each fenced lease to an immutable task/revision;
-- commit result digest and release lease atomically. No external side effects.
BEGIN;
CREATE TABLE issue59_lease_pilot.task_claims (
 fence bigint PRIMARY KEY CHECK(fence>0),
 owner_id uuid NOT NULL,
 task_id text NOT NULL CHECK(task_id ~ '^[a-z0-9-]{1,80}$'),
 revision text NOT NULL CHECK(revision ~ '^[a-f0-9]{40}$')
);
CREATE TABLE issue59_lease_pilot.task_receipts (
 task_id text NOT NULL,
 revision text NOT NULL,
 fence bigint NOT NULL UNIQUE REFERENCES issue59_lease_pilot.task_claims(fence),
 result_digest text NOT NULL CHECK(result_digest ~ '^[a-f0-9]{64}$'),
 committed_at timestamptz NOT NULL DEFAULT clock_timestamp(),
 PRIMARY KEY(task_id,revision)
);
ALTER TABLE issue59_lease_pilot.task_claims ENABLE ROW LEVEL SECURITY;
ALTER TABLE issue59_lease_pilot.task_claims FORCE ROW LEVEL SECURITY;
ALTER TABLE issue59_lease_pilot.task_receipts ENABLE ROW LEVEL SECURITY;
ALTER TABLE issue59_lease_pilot.task_receipts FORCE ROW LEVEL SECURITY;
REVOKE ALL ON issue59_lease_pilot.task_claims,issue59_lease_pilot.task_receipts FROM PUBLIC,anon,authenticated,service_role;
CREATE FUNCTION issue59_lease_pilot.acquire_task(p_owner uuid,p_ttl integer,p_task text,p_revision text) RETURNS bigint
LANGUAGE plpgsql SECURITY INVOKER SET search_path='' AS $$
DECLARE v bigint;
BEGIN
 IF p_task IS NULL OR p_task !~ '^[a-z0-9-]{1,80}$' OR p_revision IS NULL OR p_revision !~ '^[a-f0-9]{40}$' THEN RETURN NULL; END IF;
 PERFORM 1 FROM issue59_lease_pilot.queue_lease WHERE id=1 FOR UPDATE;
 IF EXISTS(SELECT 1 FROM issue59_lease_pilot.task_receipts WHERE task_id=p_task AND revision=p_revision) THEN RETURN NULL; END IF;
 v:=issue59_lease_pilot.acquire(p_owner,p_ttl);
 IF v IS NULL THEN RETURN NULL; END IF;
 INSERT INTO issue59_lease_pilot.task_claims(fence,owner_id,task_id,revision) VALUES(v,p_owner,p_task,p_revision);
 RETURN v;
END; $$;
CREATE FUNCTION issue59_lease_pilot.commit_task(p_owner uuid,p_fence bigint,p_task text,p_revision text,p_digest text) RETURNS boolean
LANGUAGE plpgsql SECURITY INVOKER SET search_path='' AS $$
DECLARE r issue59_lease_pilot.queue_lease%ROWTYPE; t timestamptz;
BEGIN
 IF p_owner IS NULL OR p_fence IS NULL OR p_task IS NULL OR p_revision IS NULL OR p_digest IS NULL OR p_digest !~ '^[a-f0-9]{64}$' THEN RETURN false; END IF;
 SELECT * INTO STRICT r FROM issue59_lease_pilot.queue_lease WHERE id=1 FOR UPDATE;
 t:=clock_timestamp();
 IF r.owner_id IS DISTINCT FROM p_owner OR r.fence<>p_fence OR r.expires_at IS NULL OR r.expires_at<=t THEN RETURN false; END IF;
 IF NOT EXISTS(SELECT 1 FROM issue59_lease_pilot.task_claims c WHERE c.fence=p_fence AND c.owner_id=p_owner AND c.task_id=p_task AND c.revision=p_revision) THEN RETURN false; END IF;
 INSERT INTO issue59_lease_pilot.task_receipts(task_id,revision,fence,result_digest) VALUES(p_task,p_revision,p_fence,p_digest) ON CONFLICT(task_id,revision) DO NOTHING;
 IF NOT FOUND THEN RETURN false; END IF;
 UPDATE issue59_lease_pilot.queue_lease SET owner_id=NULL,started_at=NULL,expires_at=NULL,last_outcome='completed',last_completed_fence=p_fence WHERE id=1;
 RETURN true;
END; $$;
REVOKE ALL ON FUNCTION issue59_lease_pilot.acquire_task(uuid,integer,text,text),issue59_lease_pilot.commit_task(uuid,bigint,text,text,text) FROM PUBLIC,anon,authenticated,service_role;
COMMIT;
