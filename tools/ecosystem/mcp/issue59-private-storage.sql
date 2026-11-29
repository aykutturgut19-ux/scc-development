-- Documented SQL bucket creation: https://supabase.com/docs/guides/storage/buckets/creating-buckets
-- Only this new bucket; no existing object metadata changes.
BEGIN;
INSERT INTO storage.buckets (id,name,public,file_size_limit,allowed_mime_types)
VALUES ('issue59-native-archive-private','issue59-native-archive-private',false,8388640,ARRAY['application/octet-stream']);
-- Restrictive policy is bucket-specific, so it does not affect other buckets.
CREATE POLICY issue59_archive_deny_client_roles ON storage.objects
AS RESTRICTIVE FOR ALL TO anon, authenticated
USING (bucket_id <> 'issue59-native-archive-private')
WITH CHECK (bucket_id <> 'issue59-native-archive-private');
COMMIT;
