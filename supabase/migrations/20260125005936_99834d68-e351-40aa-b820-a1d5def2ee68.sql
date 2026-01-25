-- Add gender column to personas table for TTS voice selection
ALTER TABLE public.personas 
ADD COLUMN gender text DEFAULT 'female' CHECK (gender IN ('male', 'female'));