-- =====================================================
-- NOW PREPARE - COMPLETE DATABASE SCHEMA
-- =====================================================

-- ROLE ENUM
CREATE TYPE public.app_role AS ENUM ('ir_admin', 'ir_member', 'executive', 'observer');

-- TOPIC CATEGORY ENUM
CREATE TYPE public.topic_category AS ENUM (
  'guidance', 'margins', 'growth', 'capital_allocation', 
  'competitive', 'regulatory', 'esg', 'macro', 'strategy', 'other'
);

-- EVENT TYPE ENUM
CREATE TYPE public.event_type AS ENUM (
  'earnings_call', 'investor_conference', 'board_meeting', 
  'analyst_day', 'roadshow', 'one_on_one', 'other'
);

-- PRIORITY ENUM
CREATE TYPE public.priority_level AS ENUM ('low', 'medium', 'high', 'critical');

-- =====================================================
-- ORGANIZATIONS TABLE
-- =====================================================
CREATE TABLE public.organizations (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  name TEXT NOT NULL,
  logo_url TEXT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

ALTER TABLE public.organizations ENABLE ROW LEVEL SECURITY;

-- =====================================================
-- PROFILES TABLE (linked to auth.users)
-- =====================================================
CREATE TABLE public.profiles (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID NOT NULL UNIQUE REFERENCES auth.users(id) ON DELETE CASCADE,
  organization_id UUID REFERENCES public.organizations(id) ON DELETE SET NULL,
  email TEXT NOT NULL,
  full_name TEXT,
  avatar_url TEXT,
  title TEXT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

ALTER TABLE public.profiles ENABLE ROW LEVEL SECURITY;

-- =====================================================
-- USER ROLES TABLE (separate from profiles for security)
-- =====================================================
CREATE TABLE public.user_roles (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  role app_role NOT NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  UNIQUE(user_id, role)
);

ALTER TABLE public.user_roles ENABLE ROW LEVEL SECURITY;

-- =====================================================
-- EVENTS TABLE
-- =====================================================
CREATE TABLE public.events (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  organization_id UUID NOT NULL REFERENCES public.organizations(id) ON DELETE CASCADE,
  title TEXT NOT NULL,
  event_type event_type NOT NULL DEFAULT 'other',
  event_date TIMESTAMPTZ NOT NULL,
  location TEXT,
  description TEXT,
  status TEXT NOT NULL DEFAULT 'upcoming' CHECK (status IN ('upcoming', 'in_progress', 'completed', 'cancelled')),
  prep_status INTEGER NOT NULL DEFAULT 0 CHECK (prep_status >= 0 AND prep_status <= 100),
  created_by UUID REFERENCES auth.users(id) ON DELETE SET NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

ALTER TABLE public.events ENABLE ROW LEVEL SECURITY;

-- =====================================================
-- EVENT MATERIALS TABLE
-- =====================================================
CREATE TABLE public.event_materials (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  event_id UUID NOT NULL REFERENCES public.events(id) ON DELETE CASCADE,
  name TEXT NOT NULL,
  file_path TEXT NOT NULL,
  file_type TEXT NOT NULL,
  file_size INTEGER,
  version INTEGER NOT NULL DEFAULT 1,
  uploaded_by UUID REFERENCES auth.users(id) ON DELETE SET NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

ALTER TABLE public.event_materials ENABLE ROW LEVEL SECURITY;

-- =====================================================
-- QUESTIONS TABLE (Master Q&A Bank)
-- =====================================================
CREATE TABLE public.questions (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  organization_id UUID NOT NULL REFERENCES public.organizations(id) ON DELETE CASCADE,
  question_text TEXT NOT NULL,
  topic topic_category NOT NULL DEFAULT 'other',
  priority priority_level NOT NULL DEFAULT 'medium',
  source TEXT,
  is_active BOOLEAN NOT NULL DEFAULT true,
  created_by UUID REFERENCES auth.users(id) ON DELETE SET NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

ALTER TABLE public.questions ENABLE ROW LEVEL SECURITY;

-- =====================================================
-- QUESTION TALKING POINTS TABLE
-- =====================================================
CREATE TABLE public.question_talking_points (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  question_id UUID NOT NULL REFERENCES public.questions(id) ON DELETE CASCADE,
  talking_point TEXT NOT NULL,
  order_index INTEGER NOT NULL DEFAULT 0,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

ALTER TABLE public.question_talking_points ENABLE ROW LEVEL SECURITY;

-- =====================================================
-- EVENT QUESTIONS TABLE (Questions assigned to events)
-- =====================================================
CREATE TABLE public.event_questions (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  event_id UUID NOT NULL REFERENCES public.events(id) ON DELETE CASCADE,
  question_id UUID NOT NULL REFERENCES public.questions(id) ON DELETE CASCADE,
  assigned_by UUID REFERENCES auth.users(id) ON DELETE SET NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  UNIQUE(event_id, question_id)
);

ALTER TABLE public.event_questions ENABLE ROW LEVEL SECURITY;

-- =====================================================
-- PERSONAS TABLE (AI Investor Personas)
-- =====================================================
CREATE TABLE public.personas (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  organization_id UUID REFERENCES public.organizations(id) ON DELETE CASCADE,
  name TEXT NOT NULL,
  description TEXT,
  avatar_url TEXT,
  traits JSONB NOT NULL DEFAULT '{}',
  is_preset BOOLEAN NOT NULL DEFAULT false,
  is_active BOOLEAN NOT NULL DEFAULT true,
  created_by UUID REFERENCES auth.users(id) ON DELETE SET NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

ALTER TABLE public.personas ENABLE ROW LEVEL SECURITY;

-- =====================================================
-- PRACTICE SESSIONS TABLE
-- =====================================================
CREATE TABLE public.practice_sessions (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  event_id UUID REFERENCES public.events(id) ON DELETE SET NULL,
  user_id UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  persona_id UUID REFERENCES public.personas(id) ON DELETE SET NULL,
  session_type TEXT NOT NULL DEFAULT 'full' CHECK (session_type IN ('full', 'quick_drill', 'review')),
  status TEXT NOT NULL DEFAULT 'in_progress' CHECK (status IN ('in_progress', 'completed', 'abandoned')),
  duration_seconds INTEGER,
  overall_score INTEGER CHECK (overall_score >= 0 AND overall_score <= 100),
  started_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  completed_at TIMESTAMPTZ,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

ALTER TABLE public.practice_sessions ENABLE ROW LEVEL SECURITY;

-- =====================================================
-- SESSION RESPONSES TABLE
-- =====================================================
CREATE TABLE public.session_responses (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  session_id UUID NOT NULL REFERENCES public.practice_sessions(id) ON DELETE CASCADE,
  question_id UUID REFERENCES public.questions(id) ON DELETE SET NULL,
  question_text TEXT NOT NULL,
  response_text TEXT,
  response_audio_url TEXT,
  ai_feedback JSONB,
  score INTEGER CHECK (score >= 0 AND score <= 100),
  duration_seconds INTEGER,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

ALTER TABLE public.session_responses ENABLE ROW LEVEL SECURITY;

-- =====================================================
-- SESSION BOOKMARKS TABLE
-- =====================================================
CREATE TABLE public.session_bookmarks (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  session_id UUID NOT NULL REFERENCES public.practice_sessions(id) ON DELETE CASCADE,
  user_id UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  timestamp_seconds INTEGER NOT NULL,
  note TEXT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

ALTER TABLE public.session_bookmarks ENABLE ROW LEVEL SECURITY;

-- =====================================================
-- COACHING NOTES TABLE
-- =====================================================
CREATE TABLE public.coaching_notes (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  session_id UUID NOT NULL REFERENCES public.practice_sessions(id) ON DELETE CASCADE,
  response_id UUID REFERENCES public.session_responses(id) ON DELETE CASCADE,
  author_id UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  note_text TEXT NOT NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

ALTER TABLE public.coaching_notes ENABLE ROW LEVEL SECURITY;

-- =====================================================
-- EVENT TEAM MEMBERS TABLE
-- =====================================================
CREATE TABLE public.event_team_members (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  event_id UUID NOT NULL REFERENCES public.events(id) ON DELETE CASCADE,
  user_id UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  role TEXT NOT NULL DEFAULT 'participant',
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  UNIQUE(event_id, user_id)
);

ALTER TABLE public.event_team_members ENABLE ROW LEVEL SECURITY;

-- =====================================================
-- SECURITY DEFINER FUNCTIONS FOR RLS
-- =====================================================

-- Function to check if user has a specific role
CREATE OR REPLACE FUNCTION public.has_role(_user_id UUID, _role app_role)
RETURNS BOOLEAN
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT EXISTS (
    SELECT 1
    FROM public.user_roles
    WHERE user_id = _user_id
      AND role = _role
  )
$$;

-- Function to check if user is IR (admin or member)
CREATE OR REPLACE FUNCTION public.is_ir_user(_user_id UUID)
RETURNS BOOLEAN
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT EXISTS (
    SELECT 1
    FROM public.user_roles
    WHERE user_id = _user_id
      AND role IN ('ir_admin', 'ir_member')
  )
$$;

-- Function to get user's organization ID
CREATE OR REPLACE FUNCTION public.get_user_org_id(_user_id UUID)
RETURNS UUID
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT organization_id
  FROM public.profiles
  WHERE user_id = _user_id
$$;

-- =====================================================
-- RLS POLICIES
-- =====================================================

-- ORGANIZATIONS POLICIES
CREATE POLICY "Users can view their own organization" ON public.organizations
  FOR SELECT USING (
    id = public.get_user_org_id(auth.uid())
  );

CREATE POLICY "IR admins can update their organization" ON public.organizations
  FOR UPDATE USING (
    id = public.get_user_org_id(auth.uid()) AND
    public.has_role(auth.uid(), 'ir_admin')
  );

-- PROFILES POLICIES
CREATE POLICY "Users can view profiles in their organization" ON public.profiles
  FOR SELECT USING (
    organization_id = public.get_user_org_id(auth.uid())
  );

CREATE POLICY "Users can update their own profile" ON public.profiles
  FOR UPDATE USING (user_id = auth.uid());

CREATE POLICY "Users can insert their own profile" ON public.profiles
  FOR INSERT WITH CHECK (user_id = auth.uid());

-- USER ROLES POLICIES
CREATE POLICY "Users can view their own roles" ON public.user_roles
  FOR SELECT USING (user_id = auth.uid());

CREATE POLICY "IR admins can view all roles in org" ON public.user_roles
  FOR SELECT USING (
    public.has_role(auth.uid(), 'ir_admin') AND
    EXISTS (
      SELECT 1 FROM public.profiles p1, public.profiles p2
      WHERE p1.user_id = auth.uid()
      AND p2.user_id = user_roles.user_id
      AND p1.organization_id = p2.organization_id
    )
  );

CREATE POLICY "IR admins can manage roles in org" ON public.user_roles
  FOR ALL USING (
    public.has_role(auth.uid(), 'ir_admin') AND
    EXISTS (
      SELECT 1 FROM public.profiles p1, public.profiles p2
      WHERE p1.user_id = auth.uid()
      AND p2.user_id = user_roles.user_id
      AND p1.organization_id = p2.organization_id
    )
  );

-- EVENTS POLICIES
CREATE POLICY "Users can view events in their organization" ON public.events
  FOR SELECT USING (
    organization_id = public.get_user_org_id(auth.uid())
  );

CREATE POLICY "IR users can create events" ON public.events
  FOR INSERT WITH CHECK (
    organization_id = public.get_user_org_id(auth.uid()) AND
    public.is_ir_user(auth.uid())
  );

CREATE POLICY "IR users can update events in their org" ON public.events
  FOR UPDATE USING (
    organization_id = public.get_user_org_id(auth.uid()) AND
    public.is_ir_user(auth.uid())
  );

CREATE POLICY "IR admins can delete events" ON public.events
  FOR DELETE USING (
    organization_id = public.get_user_org_id(auth.uid()) AND
    public.has_role(auth.uid(), 'ir_admin')
  );

-- EVENT MATERIALS POLICIES
CREATE POLICY "Users can view materials for org events" ON public.event_materials
  FOR SELECT USING (
    EXISTS (
      SELECT 1 FROM public.events e
      WHERE e.id = event_materials.event_id
      AND e.organization_id = public.get_user_org_id(auth.uid())
    )
  );

CREATE POLICY "IR users can manage materials" ON public.event_materials
  FOR ALL USING (
    public.is_ir_user(auth.uid()) AND
    EXISTS (
      SELECT 1 FROM public.events e
      WHERE e.id = event_materials.event_id
      AND e.organization_id = public.get_user_org_id(auth.uid())
    )
  );

-- QUESTIONS POLICIES
CREATE POLICY "Users can view questions in their org" ON public.questions
  FOR SELECT USING (
    organization_id = public.get_user_org_id(auth.uid())
  );

CREATE POLICY "IR users can manage questions" ON public.questions
  FOR ALL USING (
    organization_id = public.get_user_org_id(auth.uid()) AND
    public.is_ir_user(auth.uid())
  );

-- QUESTION TALKING POINTS POLICIES
CREATE POLICY "Users can view talking points" ON public.question_talking_points
  FOR SELECT USING (
    EXISTS (
      SELECT 1 FROM public.questions q
      WHERE q.id = question_talking_points.question_id
      AND q.organization_id = public.get_user_org_id(auth.uid())
    )
  );

CREATE POLICY "IR users can manage talking points" ON public.question_talking_points
  FOR ALL USING (
    public.is_ir_user(auth.uid()) AND
    EXISTS (
      SELECT 1 FROM public.questions q
      WHERE q.id = question_talking_points.question_id
      AND q.organization_id = public.get_user_org_id(auth.uid())
    )
  );

-- EVENT QUESTIONS POLICIES
CREATE POLICY "Users can view event questions" ON public.event_questions
  FOR SELECT USING (
    EXISTS (
      SELECT 1 FROM public.events e
      WHERE e.id = event_questions.event_id
      AND e.organization_id = public.get_user_org_id(auth.uid())
    )
  );

CREATE POLICY "IR users can manage event questions" ON public.event_questions
  FOR ALL USING (
    public.is_ir_user(auth.uid()) AND
    EXISTS (
      SELECT 1 FROM public.events e
      WHERE e.id = event_questions.event_id
      AND e.organization_id = public.get_user_org_id(auth.uid())
    )
  );

-- PERSONAS POLICIES
CREATE POLICY "Users can view personas" ON public.personas
  FOR SELECT USING (
    is_preset = true OR
    organization_id = public.get_user_org_id(auth.uid())
  );

CREATE POLICY "IR users can manage custom personas" ON public.personas
  FOR ALL USING (
    is_preset = false AND
    organization_id = public.get_user_org_id(auth.uid()) AND
    public.is_ir_user(auth.uid())
  );

-- PRACTICE SESSIONS POLICIES
CREATE POLICY "Users can view their own sessions" ON public.practice_sessions
  FOR SELECT USING (user_id = auth.uid());

CREATE POLICY "IR users can view sessions in org" ON public.practice_sessions
  FOR SELECT USING (
    public.is_ir_user(auth.uid()) AND
    EXISTS (
      SELECT 1 FROM public.profiles p
      WHERE p.user_id = practice_sessions.user_id
      AND p.organization_id = public.get_user_org_id(auth.uid())
    )
  );

CREATE POLICY "Users can create their own sessions" ON public.practice_sessions
  FOR INSERT WITH CHECK (user_id = auth.uid());

CREATE POLICY "Users can update their own sessions" ON public.practice_sessions
  FOR UPDATE USING (user_id = auth.uid());

-- SESSION RESPONSES POLICIES
CREATE POLICY "Users can view their session responses" ON public.session_responses
  FOR SELECT USING (
    EXISTS (
      SELECT 1 FROM public.practice_sessions ps
      WHERE ps.id = session_responses.session_id
      AND ps.user_id = auth.uid()
    )
  );

CREATE POLICY "IR users can view responses in org" ON public.session_responses
  FOR SELECT USING (
    public.is_ir_user(auth.uid()) AND
    EXISTS (
      SELECT 1 FROM public.practice_sessions ps
      JOIN public.profiles p ON p.user_id = ps.user_id
      WHERE ps.id = session_responses.session_id
      AND p.organization_id = public.get_user_org_id(auth.uid())
    )
  );

CREATE POLICY "Users can create responses in their sessions" ON public.session_responses
  FOR INSERT WITH CHECK (
    EXISTS (
      SELECT 1 FROM public.practice_sessions ps
      WHERE ps.id = session_responses.session_id
      AND ps.user_id = auth.uid()
    )
  );

-- SESSION BOOKMARKS POLICIES
CREATE POLICY "Users can manage their own bookmarks" ON public.session_bookmarks
  FOR ALL USING (user_id = auth.uid());

-- COACHING NOTES POLICIES
CREATE POLICY "Authors can manage their notes" ON public.coaching_notes
  FOR ALL USING (author_id = auth.uid());

CREATE POLICY "Session owners can view notes" ON public.coaching_notes
  FOR SELECT USING (
    EXISTS (
      SELECT 1 FROM public.practice_sessions ps
      WHERE ps.id = coaching_notes.session_id
      AND ps.user_id = auth.uid()
    )
  );

-- EVENT TEAM MEMBERS POLICIES
CREATE POLICY "Users can view team members for org events" ON public.event_team_members
  FOR SELECT USING (
    EXISTS (
      SELECT 1 FROM public.events e
      WHERE e.id = event_team_members.event_id
      AND e.organization_id = public.get_user_org_id(auth.uid())
    )
  );

CREATE POLICY "IR users can manage team members" ON public.event_team_members
  FOR ALL USING (
    public.is_ir_user(auth.uid()) AND
    EXISTS (
      SELECT 1 FROM public.events e
      WHERE e.id = event_team_members.event_id
      AND e.organization_id = public.get_user_org_id(auth.uid())
    )
  );

-- =====================================================
-- TRIGGERS FOR UPDATED_AT
-- =====================================================
CREATE OR REPLACE FUNCTION public.update_updated_at_column()
RETURNS TRIGGER AS $$
BEGIN
  NEW.updated_at = now();
  RETURN NEW;
END;
$$ LANGUAGE plpgsql SET search_path = public;

CREATE TRIGGER update_organizations_updated_at
  BEFORE UPDATE ON public.organizations
  FOR EACH ROW EXECUTE FUNCTION public.update_updated_at_column();

CREATE TRIGGER update_profiles_updated_at
  BEFORE UPDATE ON public.profiles
  FOR EACH ROW EXECUTE FUNCTION public.update_updated_at_column();

CREATE TRIGGER update_events_updated_at
  BEFORE UPDATE ON public.events
  FOR EACH ROW EXECUTE FUNCTION public.update_updated_at_column();

CREATE TRIGGER update_event_materials_updated_at
  BEFORE UPDATE ON public.event_materials
  FOR EACH ROW EXECUTE FUNCTION public.update_updated_at_column();

CREATE TRIGGER update_questions_updated_at
  BEFORE UPDATE ON public.questions
  FOR EACH ROW EXECUTE FUNCTION public.update_updated_at_column();

CREATE TRIGGER update_question_talking_points_updated_at
  BEFORE UPDATE ON public.question_talking_points
  FOR EACH ROW EXECUTE FUNCTION public.update_updated_at_column();

CREATE TRIGGER update_personas_updated_at
  BEFORE UPDATE ON public.personas
  FOR EACH ROW EXECUTE FUNCTION public.update_updated_at_column();

CREATE TRIGGER update_practice_sessions_updated_at
  BEFORE UPDATE ON public.practice_sessions
  FOR EACH ROW EXECUTE FUNCTION public.update_updated_at_column();

CREATE TRIGGER update_coaching_notes_updated_at
  BEFORE UPDATE ON public.coaching_notes
  FOR EACH ROW EXECUTE FUNCTION public.update_updated_at_column();

-- =====================================================
-- TRIGGER TO AUTO-CREATE PROFILE ON SIGNUP
-- =====================================================
CREATE OR REPLACE FUNCTION public.handle_new_user()
RETURNS TRIGGER AS $$
BEGIN
  INSERT INTO public.profiles (user_id, email, full_name, avatar_url)
  VALUES (
    NEW.id,
    NEW.email,
    COALESCE(NEW.raw_user_meta_data->>'full_name', NEW.raw_user_meta_data->>'name'),
    NEW.raw_user_meta_data->>'avatar_url'
  );
  RETURN NEW;
END;
$$ LANGUAGE plpgsql SECURITY DEFINER SET search_path = public;

CREATE TRIGGER on_auth_user_created
  AFTER INSERT ON auth.users
  FOR EACH ROW EXECUTE FUNCTION public.handle_new_user();

-- =====================================================
-- STORAGE BUCKETS
-- =====================================================
INSERT INTO storage.buckets (id, name, public) VALUES ('decks', 'decks', false);
INSERT INTO storage.buckets (id, name, public) VALUES ('documents', 'documents', false);
INSERT INTO storage.buckets (id, name, public) VALUES ('session-recordings', 'session-recordings', false);
INSERT INTO storage.buckets (id, name, public) VALUES ('avatars', 'avatars', true);

-- Storage policies for decks bucket
CREATE POLICY "Authenticated users can upload to decks" ON storage.objects
  FOR INSERT WITH CHECK (
    bucket_id = 'decks' AND auth.role() = 'authenticated'
  );

CREATE POLICY "Users can view decks in their org" ON storage.objects
  FOR SELECT USING (
    bucket_id = 'decks' AND auth.role() = 'authenticated'
  );

-- Storage policies for documents bucket
CREATE POLICY "Authenticated users can upload to documents" ON storage.objects
  FOR INSERT WITH CHECK (
    bucket_id = 'documents' AND auth.role() = 'authenticated'
  );

CREATE POLICY "Users can view documents" ON storage.objects
  FOR SELECT USING (
    bucket_id = 'documents' AND auth.role() = 'authenticated'
  );

-- Storage policies for session-recordings bucket
CREATE POLICY "Users can upload session recordings" ON storage.objects
  FOR INSERT WITH CHECK (
    bucket_id = 'session-recordings' AND auth.role() = 'authenticated'
  );

CREATE POLICY "Users can view session recordings" ON storage.objects
  FOR SELECT USING (
    bucket_id = 'session-recordings' AND auth.role() = 'authenticated'
  );

-- Storage policies for avatars bucket (public)
CREATE POLICY "Anyone can view avatars" ON storage.objects
  FOR SELECT USING (bucket_id = 'avatars');

CREATE POLICY "Authenticated users can upload avatars" ON storage.objects
  FOR INSERT WITH CHECK (
    bucket_id = 'avatars' AND auth.role() = 'authenticated'
  );

-- =====================================================
-- SEED PRESET PERSONAS
-- =====================================================
INSERT INTO public.personas (name, description, avatar_url, traits, is_preset, is_active) VALUES
(
  'The Value Investor',
  'Conservative, focused on fundamentals and long-term value creation. Asks about margins, cash flow, and sustainable competitive advantages.',
  NULL,
  '{"aggressiveness": 3, "skepticism": 5, "follow_up_persistence": 4, "focus_areas": ["margins", "cash_flow", "competitive_moat"], "style": "methodical"}',
  true,
  true
),
(
  'The Growth Analyst',
  'Aggressive, focused on revenue growth and market expansion. Pushes on TAM, customer acquisition, and scaling strategies.',
  NULL,
  '{"aggressiveness": 7, "skepticism": 4, "follow_up_persistence": 6, "focus_areas": ["revenue_growth", "tam", "market_share"], "style": "direct"}',
  true,
  true
),
(
  'The Skeptical Short',
  'Highly skeptical, probes for weaknesses and challenges assumptions. Tests executives under pressure.',
  NULL,
  '{"aggressiveness": 9, "skepticism": 9, "follow_up_persistence": 8, "focus_areas": ["risks", "accounting", "competition"], "style": "confrontational"}',
  true,
  true
),
(
  'The ESG Advocate',
  'Focused on environmental, social, and governance factors. Asks about sustainability, diversity, and corporate responsibility.',
  NULL,
  '{"aggressiveness": 4, "skepticism": 5, "follow_up_persistence": 5, "focus_areas": ["sustainability", "diversity", "governance"], "style": "thoughtful"}',
  true,
  true
),
(
  'The Macro Strategist',
  'Big picture thinker, connects company performance to broader economic trends. Asks about positioning for economic cycles.',
  NULL,
  '{"aggressiveness": 5, "skepticism": 6, "follow_up_persistence": 5, "focus_areas": ["macro_trends", "positioning", "cycle_resilience"], "style": "analytical"}',
  true,
  true
);