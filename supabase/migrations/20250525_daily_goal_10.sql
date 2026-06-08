-- Default daily application target: 10 (was 25)
ALTER TABLE members
  ALTER COLUMN daily_application_target SET DEFAULT 10;

UPDATE members
SET daily_application_target = 10
WHERE daily_application_target = 25;
