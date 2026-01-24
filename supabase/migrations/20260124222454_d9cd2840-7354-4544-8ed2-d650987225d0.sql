-- Add topic column to session_responses for AI-classified topics
ALTER TABLE session_responses 
ADD COLUMN topic TEXT;