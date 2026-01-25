import type { PersonaTraits } from '@/types/database';
import type { Json } from '@/integrations/supabase/types';

/**
 * Safely parse JSON traits data into PersonaTraits type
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

  return {
    aggressiveness: typeof t.aggressiveness === 'number' ? t.aggressiveness : defaultTraits.aggressiveness,
    skepticism: typeof t.skepticism === 'number' ? t.skepticism : defaultTraits.skepticism,
    follow_up_persistence: typeof t.follow_up_persistence === 'number' ? t.follow_up_persistence : defaultTraits.follow_up_persistence,
    focus_areas: Array.isArray(t.focus_areas) ? t.focus_areas.filter((a): a is string => typeof a === 'string') : defaultTraits.focus_areas,
    style: typeof t.style === 'string' ? t.style : defaultTraits.style,
  };
}
