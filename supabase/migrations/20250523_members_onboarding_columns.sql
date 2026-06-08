-- Onboarding progress flags (persisted for production; was added manually in Step 2)
ALTER TABLE members
  ADD COLUMN IF NOT EXISTS questionnaire_completed BOOLEAN NOT NULL DEFAULT false,
  ADD COLUMN IF NOT EXISTS call_booked BOOLEAN NOT NULL DEFAULT false,
  ADD COLUMN IF NOT EXISTS tour_completed BOOLEAN NOT NULL DEFAULT false;
