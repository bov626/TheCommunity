-- Captain's Log: contact email (where to send) and first-email sent timestamp.
-- Run in Supabase SQL editor.

ALTER TABLE clients
ADD COLUMN IF NOT EXISTS contact_email text,
ADD COLUMN IF NOT EXISTS captains_log_first_sent_at timestamptz;

COMMENT ON COLUMN clients.contact_email IS 'Real email the client uses for Captain''s Log; not shown to appliers.';
COMMENT ON COLUMN clients.captains_log_first_sent_at IS 'When the first "Wheels up" Captain''s Log was sent to this client.';
