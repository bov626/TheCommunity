-- Store extracted cover letter plain text (same pattern as resume_text).
ALTER TABLE members
  ADD COLUMN IF NOT EXISTS cover_letter_text TEXT;
