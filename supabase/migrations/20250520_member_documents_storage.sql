-- Step 3: Supabase Storage for member resume / cover letter files
-- Run in SQL Editor after creating the bucket in the dashboard.

-- Bucket: member-documents (private)
-- Object path pattern: {auth_user_id}/resume.{pdf|doc|docx} | {auth_user_id}/cover-letter.{ext}

INSERT INTO storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
VALUES (
  'member-documents',
  'member-documents',
  false,
  5242880, -- 5 MB
  ARRAY[
    'application/pdf',
    'application/msword',
    'application/vnd.openxmlformats-officedocument.wordprocessingml.document'
  ]::text[]
)
ON CONFLICT (id) DO UPDATE SET
  public = EXCLUDED.public,
  file_size_limit = EXCLUDED.file_size_limit,
  allowed_mime_types = EXCLUDED.allowed_mime_types;

-- Authenticated members: only their own folder (first path segment = auth.uid())
CREATE POLICY "Members read own storage objects"
ON storage.objects FOR SELECT
TO authenticated
USING (
  bucket_id = 'member-documents'
  AND (storage.foldername(name))[1] = auth.uid()::text
);

CREATE POLICY "Members upload own storage objects"
ON storage.objects FOR INSERT
TO authenticated
WITH CHECK (
  bucket_id = 'member-documents'
  AND (storage.foldername(name))[1] = auth.uid()::text
);

CREATE POLICY "Members update own storage objects"
ON storage.objects FOR UPDATE
TO authenticated
USING (
  bucket_id = 'member-documents'
  AND (storage.foldername(name))[1] = auth.uid()::text
);

CREATE POLICY "Members delete own storage objects"
ON storage.objects FOR DELETE
TO authenticated
USING (
  bucket_id = 'member-documents'
  AND (storage.foldername(name))[1] = auth.uid()::text
);
