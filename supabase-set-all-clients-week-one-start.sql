-- Set every client's first_application_date to the start of "last" pay week
-- (Sunday 10PM Eastern, same boundary as Captain's Log) so they all show as Week 1.
-- Run once when rolling out the email. Only updates clients not refund/done.

UPDATE clients
SET first_application_date = (
  ((date_trunc('week', now() AT TIME ZONE 'America/New_York') - interval '1 day')
   + interval '22 hours' - interval '7 days')
  AT TIME ZONE 'America/New_York'
)
WHERE status IS DISTINCT FROM 'refund'
  AND status IS DISTINCT FROM 'done';
