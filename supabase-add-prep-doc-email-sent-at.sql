-- Add "prep doc email sent" timestamp to interviews.
-- Run in Supabase SQL editor.

ALTER TABLE interviews
ADD COLUMN IF NOT EXISTS prep_doc_email_sent_at timestamptz;

COMMENT ON COLUMN interviews.prep_doc_email_sent_at IS
'When the admin sent the "prep doc ready" email to the client for this interview.';

