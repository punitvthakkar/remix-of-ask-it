-- Add columns to practice_sessions to store AI prompts for debugging/transparency
ALTER TABLE public.practice_sessions 
ADD COLUMN IF NOT EXISTS initial_prompt TEXT,
ADD COLUMN IF NOT EXISTS persona_description TEXT;

-- Create a table to store individual question/response exchanges with prompts
ALTER TABLE public.session_responses 
ADD COLUMN IF NOT EXISTS system_prompt TEXT,
ADD COLUMN IF NOT EXISTS user_prompt TEXT;