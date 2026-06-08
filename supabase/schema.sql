-- Jumpseat Community Hub — isolated database (do NOT mix with Reviewer Hub)
-- Run in a new Supabase project's SQL editor.

-- Members (one person = one account; replaces clients + appliers for this product)
CREATE TABLE members (
  id UUID PRIMARY KEY, -- same as Supabase auth.users.id
  email TEXT NOT NULL UNIQUE,
  first_name TEXT NOT NULL,
  last_name TEXT NOT NULL,
  created_at TIMESTAMPTZ DEFAULT now(),
  updated_at TIMESTAMPTZ DEFAULT now(),
  daily_application_target INTEGER NOT NULL DEFAULT 10,
  -- Job criteria (same shape as Reviewer Hub clients)
  target_job_titles TEXT[] DEFAULT '{}',
  required_skills TEXT[] DEFAULT '{}',
  nice_to_have_skills TEXT[] DEFAULT '{}',
  exclude_keywords TEXT[] DEFAULT '{}',
  years_of_experience INTEGER,
  seniority_levels TEXT[] DEFAULT '{}',
  work_arrangements TEXT[] DEFAULT '{}',
  job_work_authorization TEXT,
  employment_types TEXT[] DEFAULT '{}',
  max_travel_percent TEXT,
  exclude_clearance_jobs BOOLEAN DEFAULT true,
  holds_active_clearance BOOLEAN DEFAULT false,
  company_sizes TEXT[] DEFAULT '{}',
  min_salary INTEGER,
  job_criteria_signoff BOOLEAN DEFAULT false,
  resume_approved BOOLEAN DEFAULT false,
  cover_letter_approved BOOLEAN DEFAULT false,
  resume_url TEXT,
  cover_letter_url TEXT,
  resume_text TEXT,
  cover_letter_text TEXT,
  linkedin_url TEXT,
  -- onboarding = questionnaire/call not done; applying = hub active
  status TEXT NOT NULL DEFAULT 'onboarding',
  onboarding_transcript TEXT,
  questionnaire_completed BOOLEAN NOT NULL DEFAULT false,
  call_booked BOOLEAN NOT NULL DEFAULT false,
  tour_completed BOOLEAN NOT NULL DEFAULT false,
  -- Documents revision feedback (JSON)
  document_feedback JSONB DEFAULT '{"resume":{"text":"","status":null},"cover-letter":{"text":"","status":null},"linkedin":{"text":"","status":null}}'::jsonb
);

CREATE TABLE member_documents (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  member_id UUID NOT NULL REFERENCES members(id) ON DELETE CASCADE,
  document_type TEXT NOT NULL CHECK (document_type IN ('resume', 'cover-letter', 'linkedin')),
  file_url TEXT NOT NULL,
  file_name TEXT,
  created_at TIMESTAMPTZ DEFAULT now(),
  UNIQUE (member_id, document_type)
);

CREATE TABLE applications (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  member_id UUID NOT NULL REFERENCES members(id) ON DELETE CASCADE,
  status TEXT NOT NULL DEFAULT 'applied',
  qa_status TEXT,
  feed_job_id INTEGER NOT NULL DEFAULT -1,
  feed_source TEXT DEFAULT 'manual',
  job_title TEXT NOT NULL,
  company_name TEXT NOT NULL,
  job_url TEXT NOT NULL,
  linkedin_url TEXT,
  source TEXT,
  applied_at TIMESTAMPTZ DEFAULT now(),
  applied_date DATE,
  created_at TIMESTAMPTZ DEFAULT now(),
  updated_at TIMESTAMPTZ DEFAULT now(),
  duration_seconds INTEGER DEFAULT 0,
  status_updated_at TIMESTAMPTZ,
  followed_up BOOLEAN DEFAULT false,
  followup_method TEXT,
  job_description TEXT,
  client_gpt_answers JSONB,
  prep_doc TEXT,
  prep_doc_generated_at TIMESTAMPTZ,
  prep_doc_reviewed_at TIMESTAMPTZ
);

CREATE TABLE interviews (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  application_id UUID NOT NULL REFERENCES applications(id) ON DELETE CASCADE,
  member_id UUID NOT NULL REFERENCES members(id) ON DELETE CASCADE,
  company_name TEXT NOT NULL,
  job_title TEXT NOT NULL,
  interview_datetime TIMESTAMPTZ NOT NULL DEFAULT now(),
  interview_type TEXT DEFAULT 'Phone',
  prep_doc_status TEXT DEFAULT 'pending',
  status TEXT,
  created_at TIMESTAMPTZ DEFAULT now(),
  updated_at TIMESTAMPTZ DEFAULT now()
);

CREATE INDEX idx_applications_member_id ON applications(member_id);
CREATE INDEX idx_applications_applied_at ON applications(applied_at);
CREATE INDEX idx_member_documents_member_id ON member_documents(member_id);

ALTER TABLE members ENABLE ROW LEVEL SECURITY;
ALTER TABLE member_documents ENABLE ROW LEVEL SECURITY;
ALTER TABLE applications ENABLE ROW LEVEL SECURITY;
ALTER TABLE interviews ENABLE ROW LEVEL SECURITY;

-- Members read/update only their own row
CREATE POLICY "Members read own" ON members
  FOR SELECT USING (auth.uid() = id);

CREATE POLICY "Members update own" ON members
  FOR UPDATE USING (auth.uid() = id);

CREATE POLICY "Members read own documents" ON member_documents
  FOR SELECT USING (member_id = auth.uid());

CREATE POLICY "Members read own applications" ON applications
  FOR SELECT USING (member_id = auth.uid());

CREATE POLICY "Members insert own applications" ON applications
  FOR INSERT WITH CHECK (member_id = auth.uid());

CREATE POLICY "Members update own applications" ON applications
  FOR UPDATE USING (member_id = auth.uid());

CREATE POLICY "Members read own interviews" ON interviews
  FOR SELECT USING (member_id = auth.uid());

-- Service role (Express backend) bypasses RLS for admin account creation
