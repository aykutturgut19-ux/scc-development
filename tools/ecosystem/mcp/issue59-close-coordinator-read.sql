-- Close the single-use read acceptance. Preserve the accepted object and old grant.
BEGIN;
UPDATE issue59_transfer_control.coordinator_read_grant SET expires_at=clock_timestamp() WHERE id=1 AND run_id='46232807772';
REVOKE EXECUTE ON FUNCTION public.issue59_coordinator_read(text,text) FROM service_role;
COMMIT;
