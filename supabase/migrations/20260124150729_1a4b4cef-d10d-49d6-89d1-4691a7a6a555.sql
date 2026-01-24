-- Create table to track user tour completions
CREATE TABLE public.user_tour_progress (
  id UUID NOT NULL DEFAULT gen_random_uuid() PRIMARY KEY,
  user_id UUID NOT NULL,
  tour_id TEXT NOT NULL,
  completed_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(),
  skipped BOOLEAN NOT NULL DEFAULT false,
  created_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(),
  UNIQUE(user_id, tour_id)
);

-- Enable RLS
ALTER TABLE public.user_tour_progress ENABLE ROW LEVEL SECURITY;

-- Users can view their own progress
CREATE POLICY "Users can view their own tour progress"
ON public.user_tour_progress
FOR SELECT
USING (user_id = auth.uid());

-- Users can insert their own progress
CREATE POLICY "Users can insert their own tour progress"
ON public.user_tour_progress
FOR INSERT
WITH CHECK (user_id = auth.uid());

-- Users can update their own progress
CREATE POLICY "Users can update their own tour progress"
ON public.user_tour_progress
FOR UPDATE
USING (user_id = auth.uid());