-- Trainee-to-Applier Pipeline: Database Schema
-- Run this in the Supabase SQL editor

CREATE TABLE trainees (
  id UUID PRIMARY KEY,  -- matches Supabase auth user ID
  first_name TEXT NOT NULL,
  last_name TEXT NOT NULL,
  email TEXT NOT NULL UNIQUE,
  assigned_client_id UUID REFERENCES clients(id),
  status TEXT NOT NULL DEFAULT 'training'
    CHECK (status IN ('training', 'trial', 'confirmed', 'removed')),
  training_completed_at TIMESTAMPTZ,
  created_at TIMESTAMPTZ DEFAULT now()
);

CREATE TABLE training_progress (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  trainee_id UUID NOT NULL REFERENCES trainees(id) ON DELETE CASCADE,
  module_number INTEGER NOT NULL,
  completed_at TIMESTAMPTZ DEFAULT now(),
  UNIQUE(trainee_id, module_number)
);

ALTER TABLE trainees ENABLE ROW LEVEL SECURITY;
ALTER TABLE training_progress ENABLE ROW LEVEL SECURITY;

-- Trainees can read their own record
CREATE POLICY "Trainees read own record" ON trainees
  FOR SELECT USING (auth.uid() = id);

-- Trainees can read their own progress
CREATE POLICY "Trainees read own progress" ON training_progress
  FOR SELECT USING (trainee_id = auth.uid());

-- Trainees can insert their own progress
CREATE POLICY "Trainees insert own progress" ON training_progress
  FOR INSERT WITH CHECK (trainee_id = auth.uid());

-- Service role (backend) bypasses RLS, so admin operations work automatically
