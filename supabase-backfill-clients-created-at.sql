-- created_at = date of first application (so "days in system" is correct).
-- Run in Supabase SQL editor.

-- 1. Add column if it doesn't exist (date only: month, day, year). No default.
ALTER TABLE clients
  ADD COLUMN IF NOT EXISTS created_at date;

-- 2. PREVIEW: see what will be updated (run this first to check)
SELECT
  c.id AS client_id,
  c.first_name,
  c.last_name,
  c.created_at AS current_created_at,
  sub.first_app_date AS new_created_at
FROM clients c
JOIN (
  SELECT
    client_id,
    (MIN(COALESCE(applied_at, created_at)))::date AS first_app_date
  FROM applications
  WHERE client_id IS NOT NULL
  GROUP BY client_id
) sub ON c.id = sub.client_id
WHERE c.created_at IS NULL
ORDER BY c.last_name, c.first_name;

-- 3. APPLY: backfill (result set shows what was changed)
UPDATE clients c
SET created_at = sub.first_app_date
FROM (
  SELECT
    client_id,
    (MIN(COALESCE(applied_at, created_at)))::date AS first_app_date
  FROM applications
  WHERE client_id IS NOT NULL
  GROUP BY client_id
) sub
WHERE c.id = sub.client_id
  AND c.created_at IS NULL
RETURNING c.id, c.first_name, c.last_name, c.created_at AS set_created_at;

COMMENT ON COLUMN clients.created_at IS 'Date of first application (month, day, year); used for "days in system".';
