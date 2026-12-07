-- Add optional anonymity flag to teacher comments while preserving author_id for ownership checks
ALTER TABLE teacher_comments
  ADD COLUMN IF NOT EXISTS is_anonymous BOOLEAN NOT NULL DEFAULT false;
