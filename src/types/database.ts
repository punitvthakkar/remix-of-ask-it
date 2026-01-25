// Application types derived from database schema

export type AppRole = 'ir_admin' | 'ir_member' | 'executive' | 'observer';

export type TopicCategory = 
  | 'guidance' 
  | 'margins' 
  | 'growth' 
  | 'capital_allocation' 
  | 'competitive' 
  | 'regulatory' 
  | 'esg' 
  | 'macro' 
  | 'strategy' 
  | 'other';

export type EventType = 
  | 'earnings_call' 
  | 'investor_conference' 
  | 'board_meeting' 
  | 'analyst_day' 
  | 'roadshow' 
  | 'one_on_one' 
  | 'other';

export type PriorityLevel = 'low' | 'medium' | 'high' | 'critical';

export type EventStatus = 'upcoming' | 'in_progress' | 'completed' | 'cancelled';

export type SessionType = 'full' | 'quick_drill' | 'review';

export type SessionStatus = 'in_progress' | 'completed' | 'abandoned';

export interface Organization {
  id: string;
  name: string;
  logo_url?: string;
  created_at: string;
  updated_at: string;
}

export interface Profile {
  id: string;
  user_id: string;
  organization_id?: string;
  email: string;
  full_name?: string;
  avatar_url?: string;
  title?: string;
  created_at: string;
  updated_at: string;
}

export interface UserRole {
  id: string;
  user_id: string;
  role: AppRole;
  created_at: string;
}

export interface Event {
  id: string;
  organization_id: string;
  title: string;
  event_type: EventType;
  event_date: string;
  location?: string;
  description?: string;
  status: EventStatus;
  prep_status: number;
  created_by?: string;
  created_at: string;
  updated_at: string;
}

export interface EventMaterial {
  id: string;
  event_id: string;
  name: string;
  file_path: string;
  file_type: string;
  file_size?: number;
  version: number;
  uploaded_by?: string;
  created_at: string;
  updated_at: string;
}

export interface Question {
  id: string;
  organization_id: string;
  question_text: string;
  topic: TopicCategory;
  priority: PriorityLevel;
  source?: string;
  is_active: boolean;
  created_by?: string;
  created_at: string;
  updated_at: string;
  talking_points?: QuestionTalkingPoint[];
}

export interface QuestionTalkingPoint {
  id: string;
  question_id: string;
  talking_point: string;
  order_index: number;
  created_at: string;
  updated_at: string;
}

// Cognitive Profile Types (new model)
export interface CognitiveProfile {
  primary_mental_model: string;
  metric_hierarchy: Array<{
    metric: string;
    why_they_care: string;
    trigger_threshold: string;
  }>;
  reasoning_style: string;
  uncertainty_handling: string;
}

export interface QuestionDNA {
  structural_pattern: {
    avg_word_count: number;
    setup_style: string;
    question_density: string;
    closing_style: string;
  };
  signature_phrases: string[];
  topic_transitions: string;
}

export interface InteractionPatterns {
  management_stance: string;
  satisfaction_signals: string;
  escalation_triggers: string;
  follow_up_probability: string;
}

export interface PredictiveIndicators {
  likely_topics_given_beat: string[];
  likely_topics_given_miss: string[];
  likely_topics_given_guidance_change: string[];
  wildcard_interests: string[];
}

export interface GenerationGuidance {
  voice_description: string;
  do_patterns: string[];
  dont_patterns: string[];
  example_prompt_response?: {
    if_given: string;
    they_would_ask: string;
  };
}

export interface PersonaTraits {
  // Legacy fields (for backward compatibility with preset personas)
  aggressiveness?: number;
  skepticism?: number;
  follow_up_persistence?: number;
  focus_areas?: string[];
  style?: string;
  
  // New cognitive profile fields
  cognitive_profile?: CognitiveProfile;
  question_dna?: QuestionDNA;
  interaction_patterns?: InteractionPatterns;
  predictive_indicators?: PredictiveIndicators;
  generation_guidance?: GenerationGuidance;
}

// Sample question structure for cognitive profiles
export interface SampleQuestion {
  verbatim: string;
  context?: string;
  underlying_concern?: string;
  pattern_it_demonstrates?: string;
}

export interface Persona {
  id: string;
  organization_id?: string;
  name: string;
  description?: string;
  avatar_url?: string;
  gender?: string;
  traits: PersonaTraits;
  sample_questions?: SampleQuestion[] | string[];
  is_preset: boolean;
  is_active: boolean;
  created_by?: string;
  created_at: string;
  updated_at: string;
}

export interface PracticeSession {
  id: string;
  event_id?: string;
  user_id: string;
  persona_id?: string;
  session_type: SessionType;
  status: SessionStatus;
  duration_seconds?: number;
  overall_score?: number;
  started_at: string;
  completed_at?: string;
  created_at: string;
  updated_at: string;
  persona?: Persona;
  event?: Event;
  responses?: SessionResponse[];
}

export interface SessionResponse {
  id: string;
  session_id: string;
  question_id?: string;
  question_text: string;
  response_text?: string;
  response_audio_url?: string;
  ai_feedback?: AIFeedback;
  score?: number;
  duration_seconds?: number;
  created_at: string;
}

export interface AIFeedback {
  completeness: number;
  accuracy: number;
  clarity: number;
  conciseness: number;
  overall_assessment: string;
  suggestions: string[];
  key_points_covered: string[];
  missing_points: string[];
}


// Topic category display configuration
export const TOPIC_COLORS: Record<TopicCategory, string> = {
  guidance: 'bg-blue-100 text-blue-800 dark:bg-blue-900 dark:text-blue-200',
  margins: 'bg-green-100 text-green-800 dark:bg-green-900 dark:text-green-200',
  growth: 'bg-purple-100 text-purple-800 dark:bg-purple-900 dark:text-purple-200',
  capital_allocation: 'bg-yellow-100 text-yellow-800 dark:bg-yellow-900 dark:text-yellow-200',
  competitive: 'bg-red-100 text-red-800 dark:bg-red-900 dark:text-red-200',
  regulatory: 'bg-orange-100 text-orange-800 dark:bg-orange-900 dark:text-orange-200',
  esg: 'bg-teal-100 text-teal-800 dark:bg-teal-900 dark:text-teal-200',
  macro: 'bg-indigo-100 text-indigo-800 dark:bg-indigo-900 dark:text-indigo-200',
  strategy: 'bg-pink-100 text-pink-800 dark:bg-pink-900 dark:text-pink-200',
  other: 'bg-gray-100 text-gray-800 dark:bg-gray-900 dark:text-gray-200',
};

export const TOPIC_LABELS: Record<TopicCategory, string> = {
  guidance: 'Guidance',
  margins: 'Margins',
  growth: 'Growth',
  capital_allocation: 'Capital Allocation',
  competitive: 'Competitive',
  regulatory: 'Regulatory',
  esg: 'ESG',
  macro: 'Macro',
  strategy: 'Strategy',
  other: 'Other',
};

export const PRIORITY_COLORS: Record<PriorityLevel, string> = {
  low: 'bg-gray-100 text-gray-800 dark:bg-gray-900 dark:text-gray-200',
  medium: 'bg-blue-100 text-blue-800 dark:bg-blue-900 dark:text-blue-200',
  high: 'bg-orange-100 text-orange-800 dark:bg-orange-900 dark:text-orange-200',
  critical: 'bg-red-100 text-red-800 dark:bg-red-900 dark:text-red-200',
};

export const EVENT_TYPE_LABELS: Record<EventType, string> = {
  earnings_call: 'Earnings Call',
  investor_conference: 'Investor Conference',
  board_meeting: 'Board Meeting',
  analyst_day: 'Analyst Day',
  roadshow: 'Roadshow',
  one_on_one: '1:1 Meeting',
  other: 'Other',
};
