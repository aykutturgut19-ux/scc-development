-- #59 isolated encrypted synthetic archive transport pilot.
-- No existing application schema/table is changed. Not a Storage bucket.
BEGIN;
CREATE SCHEMA issue59_archive_pilot AUTHORIZATION postgres;
REVOKE ALL ON SCHEMA issue59_archive_pilot FROM PUBLIC, anon, authenticated, service_role;
CREATE TABLE issue59_archive_pilot.encrypted_probe (
  id text PRIMARY KEY CHECK (id = 'synthetic-archive-v1'),
  envelope bytea NOT NULL CHECK (octet_length(envelope) BETWEEN 32 AND 65536),
  created_at timestamptz NOT NULL DEFAULT clock_timestamp()
);
ALTER TABLE issue59_archive_pilot.encrypted_probe ENABLE ROW LEVEL SECURITY;
ALTER TABLE issue59_archive_pilot.encrypted_probe FORCE ROW LEVEL SECURITY;
REVOKE ALL ON TABLE issue59_archive_pilot.encrypted_probe FROM PUBLIC, anon, authenticated, service_role;
COMMIT;
