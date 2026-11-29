-- #59 private, admin-only distributed lease pilot. No existing queue/schema changes.
BEGIN;
CREATE SCHEMA issue59_lease_pilot AUTHORIZATION postgres;
REVOKE ALL ON SCHEMA issue59_lease_pilot FROM PUBLIC, anon, authenticated, service_role;
CREATE TABLE issue59_lease_pilot.queue_lease (
 id integer PRIMARY KEY CHECK(id=1),
 owner_id uuid,
 fence bigint NOT NULL DEFAULT 0 CHECK(fence>=0),
 started_at timestamptz,
 expires_at timestamptz,
 last_outcome text CHECK(last_outcome IN ('completed','blocked')),
 last_completed_fence bigint,
 CHECK ((owner_id IS NULL AND started_at IS NULL AND expires_at IS NULL) OR
        (owner_id IS NOT NULL AND started_at IS NOT NULL AND expires_at IS NOT NULL AND expires_at>started_at))
);
ALTER TABLE issue59_lease_pilot.queue_lease ENABLE ROW LEVEL SECURITY;
ALTER TABLE issue59_lease_pilot.queue_lease FORCE ROW LEVEL SECURITY;
REVOKE ALL ON TABLE issue59_lease_pilot.queue_lease FROM PUBLIC, anon, authenticated, service_role;
INSERT INTO issue59_lease_pilot.queue_lease(id) VALUES(1);
CREATE FUNCTION issue59_lease_pilot.acquire(p_owner uuid,p_ttl integer) RETURNS bigint
LANGUAGE plpgsql SECURITY INVOKER SET search_path='' AS $$
DECLARE r issue59_lease_pilot.queue_lease%ROWTYPE; t timestamptz; v bigint;
BEGIN
 IF p_owner IS NULL OR p_ttl IS NULL OR p_ttl NOT BETWEEN 10 AND 120 THEN RETURN NULL; END IF;
 SELECT * INTO STRICT r FROM issue59_lease_pilot.queue_lease WHERE id=1 FOR UPDATE;
 t:=clock_timestamp();
 IF r.owner_id IS NOT NULL AND r.expires_at>t THEN RETURN NULL; END IF;
 UPDATE issue59_lease_pilot.queue_lease SET owner_id=p_owner,fence=fence+1,started_at=t,expires_at=t+make_interval(secs=>p_ttl) WHERE id=1 RETURNING fence INTO v;
 RETURN v;
END; $$;
CREATE FUNCTION issue59_lease_pilot.renew(p_owner uuid,p_fence bigint,p_ttl integer) RETURNS boolean
LANGUAGE plpgsql SECURITY INVOKER SET search_path='' AS $$
DECLARE r issue59_lease_pilot.queue_lease%ROWTYPE; t timestamptz; deadline timestamptz;
BEGIN
 IF p_owner IS NULL OR p_fence IS NULL OR p_ttl IS NULL OR p_ttl NOT BETWEEN 10 AND 120 THEN RETURN false; END IF;
 SELECT * INTO STRICT r FROM issue59_lease_pilot.queue_lease WHERE id=1 FOR UPDATE;
 t:=clock_timestamp();
 IF r.owner_id IS DISTINCT FROM p_owner OR r.fence<>p_fence OR r.expires_at IS NULL OR r.expires_at<=t THEN RETURN false; END IF;
 deadline:=least(t+make_interval(secs=>p_ttl),r.started_at+interval '5 minutes');
 IF deadline<=t THEN RETURN false; END IF;
 UPDATE issue59_lease_pilot.queue_lease SET expires_at=greatest(expires_at,deadline) WHERE id=1;
 RETURN true;
END; $$;
CREATE FUNCTION issue59_lease_pilot.finish(p_owner uuid,p_fence bigint,p_outcome text) RETURNS boolean
LANGUAGE plpgsql SECURITY INVOKER SET search_path='' AS $$
DECLARE r issue59_lease_pilot.queue_lease%ROWTYPE; t timestamptz;
BEGIN
 IF p_owner IS NULL OR p_fence IS NULL OR p_outcome IS NULL OR p_outcome NOT IN ('completed','blocked') THEN RETURN false; END IF;
 SELECT * INTO STRICT r FROM issue59_lease_pilot.queue_lease WHERE id=1 FOR UPDATE;
 t:=clock_timestamp();
 IF r.owner_id IS DISTINCT FROM p_owner OR r.fence<>p_fence OR r.expires_at IS NULL OR r.expires_at<=t THEN RETURN false; END IF;
 UPDATE issue59_lease_pilot.queue_lease SET owner_id=NULL,started_at=NULL,expires_at=NULL,last_outcome=p_outcome,last_completed_fence=p_fence WHERE id=1;
 RETURN true;
END; $$;
REVOKE ALL ON ALL FUNCTIONS IN SCHEMA issue59_lease_pilot FROM PUBLIC,anon,authenticated,service_role;
COMMIT;
