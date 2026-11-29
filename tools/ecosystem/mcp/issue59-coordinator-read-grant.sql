-- One read-only synthetic archive acceptance. Separate grant from closed upload pilot.
BEGIN;
CREATE TABLE issue59_transfer_control.coordinator_read_grant (
 id integer PRIMARY KEY CHECK(id=1),
 run_id text CHECK(run_id ~ '^[0-9]{1,20}$'),
 expires_at timestamptz NOT NULL,
 key_reads integer NOT NULL DEFAULT 0 CHECK(key_reads BETWEEN 0 AND 1),
 object_reads integer NOT NULL DEFAULT 0 CHECK(object_reads BETWEEN 0 AND 1)
);
ALTER TABLE issue59_transfer_control.coordinator_read_grant ENABLE ROW LEVEL SECURITY;
ALTER TABLE issue59_transfer_control.coordinator_read_grant FORCE ROW LEVEL SECURITY;
REVOKE ALL ON TABLE issue59_transfer_control.coordinator_read_grant FROM PUBLIC,anon,authenticated,service_role;
GRANT SELECT ON TABLE issue59_transfer_control.coordinator_read_grant TO service_role;
GRANT UPDATE(run_id,key_reads,object_reads) ON TABLE issue59_transfer_control.coordinator_read_grant TO service_role;
INSERT INTO issue59_transfer_control.coordinator_read_grant(id,expires_at) VALUES(1,clock_timestamp()+interval '20 minutes');
CREATE FUNCTION public.issue59_coordinator_read(p_run text,p_op text) RETURNS text
LANGUAGE plpgsql SECURITY INVOKER SET search_path=''
AS $$
DECLARE granted integer; result text;
BEGIN
 IF p_run IS NULL OR p_run !~ '^[0-9]{1,20}$' OR p_op IS NULL OR p_op NOT IN ('key','download') THEN RETURN NULL; END IF;
 UPDATE issue59_transfer_control.coordinator_read_grant SET run_id=p_run,
 key_reads=key_reads+CASE WHEN p_op='key' THEN 1 ELSE 0 END,
 object_reads=object_reads+CASE WHEN p_op='download' THEN 1 ELSE 0 END
 WHERE id=1 AND expires_at>clock_timestamp()
 AND (run_id IS NULL OR run_id=p_run)
 AND ((p_op='key' AND key_reads=0 AND object_reads=0) OR (p_op='download' AND key_reads=1 AND object_reads=0))
 RETURNING id INTO granted;
 IF granted IS NULL THEN RETURN NULL; END IF;
 IF p_op='download' THEN RETURN 'OK'; END IF;
 SELECT v.decrypted_secret INTO result FROM vault.decrypted_secrets v
 JOIN issue59_transfer_control.grant_state g ON g.vault_id=v.id
 WHERE g.id=1 AND g.run_id='46231310354' AND g.expires_at<=clock_timestamp();
 RETURN result;
END;
$$;
REVOKE ALL ON FUNCTION public.issue59_coordinator_read(text,text) FROM PUBLIC,anon,authenticated,service_role;
GRANT EXECUTE ON FUNCTION public.issue59_coordinator_read(text,text) TO service_role;
COMMIT;
