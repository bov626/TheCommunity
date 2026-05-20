-- Track which interviews have been included in a digest email so we never send the same one twice.
-- Run in Supabase SQL editor.

ALTER TABLE interviews
ADD COLUMN IF NOT EXISTS digest_sent_at timestamptz;

COMMENT ON COLUMN interviews.digest_sent_at IS 'When this interview was included in the twice-daily digest email; used so the same interview is never emailed again.';
