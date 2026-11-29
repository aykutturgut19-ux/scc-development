-- End this one-time synthetic acceptance grant. Keep the encrypted object and its Vault key as evidence.
BEGIN;
UPDATE issue59_transfer_control.grant_state SET expires_at=clock_timestamp() WHERE id=1 AND run_id='46231310354';
REVOKE EXECUTE ON FUNCTION public.issue59_key_for_run(text) FROM service_role;
COMMIT;
