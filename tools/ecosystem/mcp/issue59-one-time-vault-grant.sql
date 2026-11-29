-- One-time synthetic test key. No literal secret in SQL, logs or Git.
BEGIN;
CREATE SCHEMA issue59_transfer_control AUTHORIZATION postgres;
REVOKE ALL ON SCHEMA issue59_transfer_control FROM PUBLIC, anon, authenticated, service_role;
CREATE TABLE issue59_transfer_control.grant_state (
  id integer PRIMARY KEY CHECK (id=1),
  vault_id uuid NOT NULL,
  run_id text CHECK (run_id ~ '^[0-9]{1,20}$'),
  expires_at timestamptz NOT NULL
);
ALTER TABLE issue59_transfer_control.grant_state ENABLE ROW LEVEL SECURITY;
ALTER TABLE issue59_transfer_control.grant_state FORCE ROW LEVEL SECURITY;
REVOKE ALL ON TABLE issue59_transfer_control.grant_state FROM PUBLIC, anon, authenticated, service_role;
GRANT USAGE ON SCHEMA issue59_transfer_control TO service_role;
GRANT SELECT ON issue59_transfer_control.grant_state TO service_role;
GRANT UPDATE (run_id) ON issue59_transfer_control.grant_state TO service_role;
INSERT INTO issue59_transfer_control.grant_state(id,vault_id,expires_at)
VALUES (1,vault.create_secret(encode(extensions.gen_random_bytes(32),'hex'),'issue59_archive_transfer_pilot_v1','Synthetic one-time graph transfer; not a production archive key'),clock_timestamp()+interval '30 minutes');
CREATE FUNCTION public.issue59_key_for_run(p_run text) RETURNS text
LANGUAGE plpgsql SECURITY INVOKER SET search_path = ''
AS $$
DECLARE secret_id uuid; result text;
BEGIN
 IF p_run IS NULL OR p_run !~ '^[0-9]{1,20}$' THEN RETURN NULL; END IF;
 UPDATE issue59_transfer_control.grant_state SET run_id=p_run
 WHERE id=1 AND expires_at>clock_timestamp() AND (run_id IS NULL OR run_id=p_run)
 RETURNING vault_id INTO secret_id;
 IF secret_id IS NULL THEN RETURN NULL; END IF;
 SELECT decrypted_secret INTO result FROM vault.decrypted_secrets WHERE id=secret_id;
 RETURN result;
END;
$$;
REVOKE ALL ON FUNCTION public.issue59_key_for_run(text) FROM PUBLIC, anon, authenticated, service_role;
GRANT EXECUTE ON FUNCTION public.issue59_key_for_run(text) TO service_role;
COMMIT;
