-- Additive candidate only, never applied to cloud DB in this acceptance.
BEGIN;
CREATE FUNCTION issue59_lease_pilot.require_result_bytes() RETURNS trigger
LANGUAGE plpgsql SECURITY INVOKER SET search_path='' AS $$
DECLARE v bigint;
BEGIN
 IF TG_TABLE_NAME='task_receipts' THEN v:=NEW.fence;
 ELSE
  IF NEW.last_outcome IS DISTINCT FROM 'completed' OR NEW.last_completed_fence IS NULL OR NEW.last_completed_fence IS NOT DISTINCT FROM OLD.last_completed_fence THEN RETURN NULL; END IF;
  v:=NEW.last_completed_fence;
 END IF;
 IF EXISTS(SELECT 1 FROM issue59_lease_pilot.result_roles WHERE fence=v) AND NOT EXISTS(
 SELECT 1 FROM issue59_lease_pilot.result_payloads p JOIN issue59_lease_pilot.task_receipts r USING(task_id,revision)
 WHERE p.fence=v AND r.fence=v AND r.result_digest=encode(sha256(p.payload),'hex')
 ) THEN RAISE EXCEPTION 'fenced_result_bytes_required'; END IF;
 RETURN NULL;
END; $$;
CREATE CONSTRAINT TRIGGER require_receipt_bytes AFTER INSERT ON issue59_lease_pilot.task_receipts DEFERRABLE INITIALLY DEFERRED FOR EACH ROW EXECUTE FUNCTION issue59_lease_pilot.require_result_bytes();
CREATE CONSTRAINT TRIGGER require_completion_bytes AFTER UPDATE ON issue59_lease_pilot.queue_lease DEFERRABLE INITIALLY DEFERRED FOR EACH ROW EXECUTE FUNCTION issue59_lease_pilot.require_result_bytes();
REVOKE ALL ON FUNCTION issue59_lease_pilot.require_result_bytes() FROM PUBLIC,anon,authenticated,service_role;
COMMIT;
