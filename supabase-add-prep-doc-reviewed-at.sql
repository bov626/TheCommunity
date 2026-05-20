-- Track when an admin has reviewed an auto-generated prep doc (clears "New Interviews" queue).
ALTER TABLE applications
ADD COLUMN IF NOT EXISTS prep_doc_reviewed_at timestamptz;

COMMENT ON COLUMN applications.prep_doc_reviewed_at IS
  'When an admin reviewed and saved the prep doc; null means still in the New Interviews queue.';
