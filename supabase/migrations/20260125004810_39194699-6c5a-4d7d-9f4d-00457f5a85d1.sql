-- Drop unused tables
DROP TABLE IF EXISTS public.session_bookmarks;
DROP TABLE IF EXISTS public.coaching_notes;
DROP TABLE IF EXISTS public.event_questions;
DROP TABLE IF EXISTS public.event_team_members;

-- Drop unused storage buckets
DELETE FROM storage.buckets WHERE id = 'documents';
DELETE FROM storage.buckets WHERE id = 'session-recordings';