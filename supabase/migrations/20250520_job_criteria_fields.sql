-- Additional job criteria fields on members (run in Supabase SQL editor if not applied)

ALTER TABLE members
  ADD COLUMN IF NOT EXISTS work_arrangements TEXT[] DEFAULT '{}',
  ADD COLUMN IF NOT EXISTS job_work_authorization TEXT,
  ADD COLUMN IF NOT EXISTS employment_types TEXT[] DEFAULT '{}',
  ADD COLUMN IF NOT EXISTS max_travel_percent TEXT,
  ADD COLUMN IF NOT EXISTS exclude_clearance_jobs BOOLEAN DEFAULT true,
  ADD COLUMN IF NOT EXISTS holds_active_clearance BOOLEAN DEFAULT false,
  ADD COLUMN IF NOT EXISTS company_sizes TEXT[] DEFAULT '{}';
