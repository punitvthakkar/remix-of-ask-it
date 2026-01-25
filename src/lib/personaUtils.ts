import type { 
  PersonaTraits, 
  CognitiveProfile, 
  QuestionDNA, 
  InteractionPatterns, 
  PredictiveIndicators, 
  GenerationGuidance 
} from '@/types/database';
import type { Json } from '@/integrations/supabase/types';

/**
 * Safely parse JSON traits data into PersonaTraits type
 * Supports both legacy (simple numeric traits) and new (cognitive profile) formats
 */
export function parsePersonaTraits(traits: Json): PersonaTraits {
  const defaultTraits: PersonaTraits = {
    aggressiveness: 5,
    skepticism: 5,
    follow_up_persistence: 5,
    focus_areas: [],
    style: 'professional',
  };

  if (!traits || typeof traits !== 'object' || Array.isArray(traits)) {
    return defaultTraits;
  }

  const t = traits as Record<string, unknown>;

  // Check if this is the new cognitive profile format
  if (t.cognitive_profile) {
    return {
      // Include cognitive profile fields
      cognitive_profile: t.cognitive_profile as CognitiveProfile,
      question_dna: t.question_dna as QuestionDNA | undefined,
      interaction_patterns: t.interaction_patterns as InteractionPatterns | undefined,
      predictive_indicators: t.predictive_indicators as PredictiveIndicators | undefined,
      generation_guidance: t.generation_guidance as GenerationGuidance | undefined,
      // Also include legacy fields for backward-compatible display
      aggressiveness: typeof t.aggressiveness === 'number' ? t.aggressiveness : defaultTraits.aggressiveness,
      skepticism: typeof t.skepticism === 'number' ? t.skepticism : defaultTraits.skepticism,
      follow_up_persistence: typeof t.follow_up_persistence === 'number' ? t.follow_up_persistence : defaultTraits.follow_up_persistence,
      focus_areas: Array.isArray(t.focus_areas) ? t.focus_areas.filter((a): a is string => typeof a === 'string') : defaultTraits.focus_areas,
      style: typeof t.style === 'string' ? t.style : defaultTraits.style,
    };
  }

  // Legacy format parsing
  return {
    aggressiveness: typeof t.aggressiveness === 'number' ? t.aggressiveness : defaultTraits.aggressiveness,
    skepticism: typeof t.skepticism === 'number' ? t.skepticism : defaultTraits.skepticism,
    follow_up_persistence: typeof t.follow_up_persistence === 'number' ? t.follow_up_persistence : defaultTraits.follow_up_persistence,
    focus_areas: Array.isArray(t.focus_areas) ? t.focus_areas.filter((a): a is string => typeof a === 'string') : defaultTraits.focus_areas,
    style: typeof t.style === 'string' ? t.style : defaultTraits.style,
  };
}

/**
 * Check if persona has the new cognitive profile format
 */
export function hasCognitiveProfile(traits: PersonaTraits): boolean {
  return !!traits.cognitive_profile;
}

/**
 * Get the management stance label for display
 */
export function getManagementStanceLabel(stance: string): string {
  const labels: Record<string, string> = {
    prosecutorial: 'Prosecutorial',
    neutral_professional: 'Professional',
    collaborative: 'Collaborative',
    deferential: 'Deferential',
  };
  return labels[stance] || stance;
}

/**
 * Get the follow-up probability label for display
 */
export function getFollowUpLabel(probability: string): string {
  const labels: Record<string, string> = {
    high: 'High Follow-up',
    medium: 'Medium Follow-up',
    low: 'Low Follow-up',
  };
  return labels[probability] || probability;
}

/**
 * Map management stance to aggressiveness value for legacy compatibility
 */
export function mapStanceToAggressiveness(stance: string): number {
  switch (stance) {
    case 'prosecutorial': return 9;
    case 'neutral_professional': return 6;
    case 'collaborative': return 4;
    case 'deferential': return 2;
    default: return 5;
  }
}

/**
 * Map follow-up probability to skepticism value for legacy compatibility
 */
export function mapFollowUpToSkepticism(probability: string): number {
  switch (probability) {
    case 'high': return 8;
    case 'medium': return 5;
    case 'low': return 3;
    default: return 5;
  }
}

/**
 * Map follow-up probability to persistence value for legacy compatibility
 */
export function mapFollowUpToPersistence(probability: string): number {
  switch (probability) {
    case 'high': return 9;
    case 'medium': return 5;
    case 'low': return 3;
    default: return 5;
  }
}

/**
 * Get the color class for management stance badge
 */
export function getStanceColor(stance: string): string {
  switch (stance) {
    case 'prosecutorial': 
      return 'bg-red-100 text-red-800 dark:bg-red-900 dark:text-red-200';
    case 'neutral_professional': 
      return 'bg-blue-100 text-blue-800 dark:bg-blue-900 dark:text-blue-200';
    case 'collaborative': 
      return 'bg-green-100 text-green-800 dark:bg-green-900 dark:text-green-200';
    case 'deferential': 
      return 'bg-gray-100 text-gray-800 dark:bg-gray-900 dark:text-gray-200';
    default: 
      return 'bg-muted text-muted-foreground';
  }
}

/**
 * Get the color class for follow-up probability badge
 */
export function getFollowUpColor(probability: string): string {
  switch (probability) {
    case 'high': 
      return 'bg-orange-100 text-orange-800 dark:bg-orange-900 dark:text-orange-200';
    case 'medium': 
      return 'bg-yellow-100 text-yellow-800 dark:bg-yellow-900 dark:text-yellow-200';
    case 'low': 
      return 'bg-green-100 text-green-800 dark:bg-green-900 dark:text-green-200';
    default: 
      return 'bg-muted text-muted-foreground';
  }
}
