-- Backfill clients.first_application_date from their oldest application.
-- Run in Supabase SQL editor. Safe to run multiple times (only updates where first_application_date IS NULL).

-- 1. PREVIEW: see what will be updated (run this first to check)
SELECT
  c.id AS client_id,
  c.first_name,
  c.last_name,
  c.first_application_date AS current_first_application_date,
  sub.first_app_at AS new_first_application_date
FROM clients c
JOIN (
  SELECT
    client_id,
    MIN(COALESCE(applied_at, created_at)) AS first_app_at
  FROM applications
  WHERE client_id IS NOT NULL
  GROUP BY client_id
) sub ON c.id = sub.client_id
WHERE c.first_application_date IS NULL
ORDER BY c.last_name, c.first_name;

-- 2. APPLY: run the update (result set shows what was changed)
UPDATE clients c
SET first_application_date = sub.first_app_at
FROM (
  SELECT
    client_id,
    MIN(COALESCE(applied_at, created_at)) AS first_app_at
  FROM applications
  WHERE client_id IS NOT NULL
  GROUP BY client_id
) sub
WHERE c.id = sub.client_id
  AND c.first_application_date IS NULL
RETURNING c.id, c.first_name, c.last_name, c.first_application_date AS set_first_application_date;
