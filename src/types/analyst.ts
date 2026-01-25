// Cognitive profiling types for extracted analyst personas

export interface MetricHierarchyItem {
  metric: string;
  why_they_care: string;
  trigger_threshold: string;
}

export interface CognitiveProfile {
  primary_mental_model: string;
  metric_hierarchy: MetricHierarchyItem[];
  reasoning_style: 'first_principles' | 'comparative' | 'trend_extrapolation' | 'scenario_based' | 'model_reconciliation' | string;
  uncertainty_handling: string;
}

export interface StructuralPattern {
  avg_word_count: number;
  setup_style: 'none' | 'brief_context' | 'thesis_statement' | 'data_citation' | string;
  question_density: 'single' | 'chained_2' | 'multi_part_3plus' | string;
  closing_style: 'open_ended' | 'binary' | 'quantitative_target' | string;
}

export interface QuestionDNA {
  structural_pattern: StructuralPattern;
  signature_phrases: string[];
  topic_transitions: string;
}

export interface InteractionPatterns {
  management_stance: 'deferential' | 'collaborative' | 'prosecutorial' | 'neutral_professional' | string;
  satisfaction_signals: string;
  escalation_triggers: string;
  follow_up_probability: 'low' | 'medium' | 'high' | string;
}

export interface PredictiveIndicators {
  likely_topics_given_beat: string[];
  likely_topics_given_miss: string[];
  likely_topics_given_guidance_change: string[];
  wildcard_interests: string[];
}

export interface SampleQuestion {
  verbatim: string;
  context: string;
  underlying_concern: string;
  pattern_it_demonstrates: string;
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

export interface AnalystId {
  name: string;
  firm: string | null;
  coverage_signals: string[];
}

export interface ExtractedAnalystProfile {
  analyst_id: AnalystId;
  cognitive_profile: CognitiveProfile;
  question_dna: QuestionDNA;
  interaction_patterns: InteractionPatterns;
  predictive_indicators: PredictiveIndicators;
  sample_questions: SampleQuestion[];
  generation_guidance: GenerationGuidance;
}
