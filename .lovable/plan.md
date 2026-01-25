
# Cognitive Profiling System Overhaul

## Overview

This plan migrates the persona system from the current **simple trait-based model** (aggressiveness/skepticism/persistence as 1-10 numbers) to a **cognitive profiling model** that captures the analyst's mental operating system, enabling the AI to generate questions that are genuinely indistinguishable from what that specific analyst would ask.

## Current vs. New Model

```text
CURRENT MODEL (Simple Traits)
┌──────────────────────────────────────────────────────────────┐
│ aggressiveness: 7                                            │
│ skepticism: 8                                                │
│ follow_up_persistence: 6                                     │
│ focus_areas: ["margins", "growth"]                           │
│ style: "Direct and confrontational"                          │
└──────────────────────────────────────────────────────────────┘

NEW MODEL (Cognitive Profile)
┌──────────────────────────────────────────────────────────────┐
│ cognitive_profile:                                           │
│   primary_mental_model: "Believes gross margin guidance is   │
│                          conservative due to cost assumptions"│
│   metric_hierarchy: [{ metric: "sequential growth rate",     │
│                       trigger_threshold: ">2% divergence" }] │
│   reasoning_style: "first_principles"                        │
│   uncertainty_handling: "probes with hypotheticals"          │
│                                                              │
│ question_dna:                                                │
│   structural_pattern: { setup_style: "thesis_statement",     │
│                         question_density: "chained_2" }      │
│   signature_phrases: ["walk me through", "help me reconcile"]│
│                                                              │
│ interaction_patterns:                                        │
│   management_stance: "prosecutorial"                         │
│   escalation_triggers: "vague answers on margins"            │
│   follow_up_probability: "high"                              │
│                                                              │
│ predictive_indicators:                                       │
│   likely_topics_given_beat: ["capital allocation"]           │
│   likely_topics_given_miss: ["cost structure", "guidance"]   │
│                                                              │
│ generation_guidance:                                         │
│   voice_description: "Sharp, data-driven, always anchors..." │
│   do_patterns: ["cites specific numbers", "builds on prior"] │
│   dont_patterns: ["never asks vague open-ended questions"]   │
└──────────────────────────────────────────────────────────────┘
```

## Affected Components

| Layer | Files | Change Required |
|-------|-------|-----------------|
| **Types** | `src/types/analyst.ts`, `src/types/database.ts` | New interfaces for cognitive profile structure |
| **Edge Functions** | `analyze-transcript/index.ts` | Already updated (new prompt provided) |
| | `practice-session/index.ts` | Update `buildPersonaCharacter()` to use cognitive profile |
| **UI Components** | `AnalystProfileCard.tsx` | Redesign to display cognitive profile sections |
| | `PersonaDetailDialog.tsx` | Overhaul to edit/view new profile structure |
| | `PersonaCard.tsx` | Update summary display |
| | `TranscriptAnalyzer.tsx` | Update save logic for new structure |
| **Utilities** | `personaUtils.ts` | New parser for cognitive traits |
| **Pages** | `PracticeModePage.tsx`, `ProgressPage.tsx`, `SessionDetailPage.tsx` | Update persona display |

---

## Step 1: Define New Type Interfaces

**File:** `src/types/analyst.ts`

Replace the current `ExtractedAnalystProfile` interface with the new cognitive profiling structure that matches the AI output:

```typescript
export interface ExtractedAnalystProfile {
  analyst_id: {
    name: string;
    firm: string | null;
    coverage_signals: string[];
  };
  
  cognitive_profile: {
    primary_mental_model: string;
    metric_hierarchy: Array<{
      metric: string;
      why_they_care: string;
      trigger_threshold: string;
    }>;
    reasoning_style: 'first_principles' | 'comparative' | 'trend_extrapolation' | 'scenario_based' | 'model_reconciliation';
    uncertainty_handling: string;
  };
  
  question_dna: {
    structural_pattern: {
      avg_word_count: number;
      setup_style: 'none' | 'brief_context' | 'thesis_statement' | 'data_citation';
      question_density: 'single' | 'chained_2' | 'multi_part_3plus';
      closing_style: 'open_ended' | 'binary' | 'quantitative_target';
    };
    signature_phrases: string[];
    topic_transitions: string;
  };
  
  interaction_patterns: {
    management_stance: 'deferential' | 'collaborative' | 'prosecutorial' | 'neutral_professional';
    satisfaction_signals: string;
    escalation_triggers: string;
    follow_up_probability: 'low' | 'medium' | 'high';
  };
  
  predictive_indicators: {
    likely_topics_given_beat: string[];
    likely_topics_given_miss: string[];
    likely_topics_given_guidance_change: string[];
    wildcard_interests: string[];
  };
  
  sample_questions: Array<{
    verbatim: string;
    context: string;
    underlying_concern: string;
    pattern_it_demonstrates: string;
  }>;
  
  generation_guidance: {
    voice_description: string;
    do_patterns: string[];
    dont_patterns: string[];
    example_prompt_response: {
      if_given: string;
      they_would_ask: string;
    };
  };
}
```

**File:** `src/types/database.ts`

Update `PersonaTraits` interface to accommodate both legacy simple traits (for backward compatibility with preset personas) and the new cognitive profile:

```typescript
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
```

---

## Step 2: Update Edge Function - practice-session

**File:** `supabase/functions/practice-session/index.ts`

Update `buildPersonaCharacter()` to use the new cognitive profile when available, falling back to legacy traits for preset personas:

```typescript
function buildPersonaCharacter(
  name: string | undefined,
  description: string | undefined,
  traits: PersonaTraits | undefined,
  sampleQuestions: SampleQuestion[] | string[] | undefined,
): string {
  // Check if we have a cognitive profile (new format)
  if (traits?.cognitive_profile) {
    return buildFromCognitiveProfile(name, description, traits, sampleQuestions);
  }
  
  // Fall back to legacy trait-based building
  return buildFromLegacyTraits(name, description, traits, sampleQuestions);
}

function buildFromCognitiveProfile(
  name: string | undefined,
  description: string | undefined,
  traits: PersonaTraits,
  sampleQuestions: SampleQuestion[] | string[] | undefined,
): string {
  const cp = traits.cognitive_profile!;
  const qd = traits.question_dna;
  const ip = traits.interaction_patterns;
  const gg = traits.generation_guidance;
  
  let prompt = `You are ${name || "an investor analyst"}.

MENTAL MODEL:
${cp.primary_mental_model}

WHAT TRIGGERS YOUR QUESTIONS:
${cp.metric_hierarchy?.map(m => `- ${m.metric}: You care because ${m.why_they_care}. You speak up when ${m.trigger_threshold}`).join('\n')}

REASONING APPROACH:
You think in a ${cp.reasoning_style} manner. ${cp.uncertainty_handling}`;

  if (ip) {
    prompt += `\n\nINTERACTION STYLE:
Your stance with management: ${ip.management_stance}
What satisfies you: ${ip.satisfaction_signals}
What makes you push harder: ${ip.escalation_triggers}
Follow-up tendency: ${ip.follow_up_probability}`;
  }

  if (qd) {
    prompt += `\n\nQUESTION STRUCTURE:
- Setup style: ${qd.structural_pattern?.setup_style}
- Density: ${qd.structural_pattern?.question_density}
- Your signature phrases: "${qd.signature_phrases?.join('", "')}"`;
  }

  if (gg) {
    prompt += `\n\nVOICE GUIDELINES:
${gg.voice_description}

ALWAYS DO: ${gg.do_patterns?.join(', ')}
NEVER DO: ${gg.dont_patterns?.join(', ')}`;
  }

  // Add verbatim sample questions for voice matching
  if (sampleQuestions && sampleQuestions.length > 0) {
    const questions = typeof sampleQuestions[0] === 'string' 
      ? sampleQuestions as string[]
      : (sampleQuestions as SampleQuestion[]).map(sq => sq.verbatim);
    
    prompt += `\n\nYOUR ACTUAL VOICE - These are questions you have asked:
${questions.map((q, i) => `${i + 1}. "${q}"`).join('\n')}

Match this phrasing, rhythm, and specificity.`;
  }

  return prompt;
}
```

---

## Step 3: Update TranscriptAnalyzer Save Logic

**File:** `src/components/personas/TranscriptAnalyzer.tsx`

Update `savePersona()` to map the new AI output structure to the database:

```typescript
const savePersona = async (profileData: ExtractedAnalystProfile) => {
  const personaData = {
    name: profileData.analyst_id.firm 
      ? `${profileData.analyst_id.name} (${profileData.analyst_id.firm})`
      : profileData.analyst_id.name,
    description: profileData.generation_guidance.voice_description,
    traits: {
      // Store the full cognitive profile
      cognitive_profile: profileData.cognitive_profile,
      question_dna: profileData.question_dna,
      interaction_patterns: profileData.interaction_patterns,
      predictive_indicators: profileData.predictive_indicators,
      generation_guidance: profileData.generation_guidance,
      
      // Also map to legacy fields for backward-compatible display
      aggressiveness: mapStanceToAggressiveness(profileData.interaction_patterns.management_stance),
      skepticism: mapFollowUpToSkepticism(profileData.interaction_patterns.follow_up_probability),
      follow_up_persistence: mapFollowUpToPersistence(profileData.interaction_patterns.follow_up_probability),
      focus_areas: profileData.predictive_indicators.likely_topics_given_miss.slice(0, 5),
      style: profileData.interaction_patterns.management_stance,
    },
    sample_questions: profileData.sample_questions.map(sq => sq.verbatim),
    organization_id: profile.organization_id,
    created_by: user.id,
    is_preset: false,
    is_active: true,
  };
  // ... rest of save logic
};

// Helper functions to derive legacy numeric values
function mapStanceToAggressiveness(stance: string): number {
  switch (stance) {
    case 'prosecutorial': return 9;
    case 'neutral_professional': return 6;
    case 'collaborative': return 4;
    case 'deferential': return 2;
    default: return 5;
  }
}

function mapFollowUpToSkepticism(probability: string): number {
  switch (probability) {
    case 'high': return 8;
    case 'medium': return 5;
    case 'low': return 3;
    default: return 5;
  }
}
```

---

## Step 4: Update AnalystProfileCard (Extraction Preview)

**File:** `src/components/personas/AnalystProfileCard.tsx`

Complete redesign to display cognitive profile sections:

```text
┌─────────────────────────────────────────────────────────────┐
│ [Checkbox] [Avatar] Sarah Chen                              │
│                     Goldman Sachs          [High Follow-up] │
├─────────────────────────────────────────────────────────────┤
│ 🧠 Mental Model                                             │
│ "Believes margin expansion is overstated due to mix shift"  │
│                                                             │
│ 📊 Key Metrics                                              │
│ • Sequential growth rates (triggers on >2% divergence)      │
│ • Gross margin bridge (cares about mix vs pricing)          │
│                                                             │
│ 💬 Question Style                                           │
│ Thesis statement → Chained questions → Open-ended close     │
│ Phrases: "walk me through", "help me reconcile"             │
│                                                             │
│ 🎯 Predictive Triggers                                      │
│ If beat: capital allocation, buybacks                       │
│ If miss: cost structure, guidance assumptions               │
│                                                             │
│ 📝 Sample Question                                          │
│ "The 200bps margin beat looks impressive, but how much      │
│  came from timing vs structural improvement?"               │
└─────────────────────────────────────────────────────────────┘
```

---

## Step 5: Update PersonaDetailDialog (Edit/View)

**File:** `src/components/personas/PersonaDetailDialog.tsx`

Restructure the dialog to show:

1. **Header**: Name, firm, coverage signals
2. **Cognitive Profile Section**: Mental model, metric hierarchy, reasoning style
3. **Question DNA Section**: Structure pattern, signature phrases
4. **Interaction Patterns**: Management stance, escalation triggers
5. **Predictive Indicators**: Topics by scenario
6. **Voice Samples**: Verbatim questions with context
7. **AI Prompt Preview**: Updated to show the new prompt format

The edit mode will allow modifying:
- Mental model (textarea)
- Management stance (dropdown)
- Follow-up probability (dropdown)
- Signature phrases (tag input)
- Do/don't patterns (lists)

---

## Step 6: Update PersonaCard (List View)

**File:** `src/components/shared/PersonaCard.tsx`

Update the compact and full card views to show key cognitive profile elements:

```text
Full Card:
┌─────────────────────────────────────────────────────────────┐
│ [Avatar] Sarah Chen (Goldman)              [Prosecutorial]  │
│                                                             │
│ "Believes sequential growth matters more than YoY..."       │
│                                                             │
│ 💡 If results miss, will probe: cost structure, guidance    │
│                                                             │
│ [Margins] [Growth] [Capital Allocation]                     │
└─────────────────────────────────────────────────────────────┘

Compact Card:
┌─────────────────────────────────────────────────────────────┐
│ [Avatar] Sarah Chen     [Prosecutorial] [High Follow-up]    │
└─────────────────────────────────────────────────────────────┘
```

---

## Step 7: Update personaUtils.ts

**File:** `src/lib/personaUtils.ts`

Add parser that handles both legacy and new formats:

```typescript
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

  // Return as-is if it has cognitive_profile (new format)
  if (t.cognitive_profile) {
    return {
      ...defaultTraits,
      cognitive_profile: t.cognitive_profile as CognitiveProfile,
      question_dna: t.question_dna as QuestionDNA,
      interaction_patterns: t.interaction_patterns as InteractionPatterns,
      predictive_indicators: t.predictive_indicators as PredictiveIndicators,
      generation_guidance: t.generation_guidance as GenerationGuidance,
      // Also include legacy fields if present (for display compatibility)
      aggressiveness: typeof t.aggressiveness === 'number' ? t.aggressiveness : 5,
      skepticism: typeof t.skepticism === 'number' ? t.skepticism : 5,
      follow_up_persistence: typeof t.follow_up_persistence === 'number' ? t.follow_up_persistence : 5,
      focus_areas: Array.isArray(t.focus_areas) ? t.focus_areas : [],
      style: typeof t.style === 'string' ? t.style : 'professional',
    };
  }

  // Legacy format parsing (unchanged)
  return {
    aggressiveness: typeof t.aggressiveness === 'number' ? t.aggressiveness : 5,
    skepticism: typeof t.skepticism === 'number' ? t.skepticism : 5,
    follow_up_persistence: typeof t.follow_up_persistence === 'number' ? t.follow_up_persistence : 5,
    focus_areas: Array.isArray(t.focus_areas) ? t.focus_areas.filter((a): a is string => typeof a === 'string') : [],
    style: typeof t.style === 'string' ? t.style : 'professional',
  };
}

// Helper to check if persona has cognitive profile
export function hasCognitiveProfile(traits: PersonaTraits): boolean {
  return !!traits.cognitive_profile;
}
```

---

## Backward Compatibility Strategy

Preset personas will continue to use the legacy trait format. The system will:

1. **Detection**: Check for `traits.cognitive_profile` to determine format
2. **Display**: Show appropriate UI based on format
3. **Practice Session**: `buildPersonaCharacter()` uses appropriate builder
4. **No Migration**: Existing preset personas work without changes

---

## File Change Summary

| File | Action |
|------|--------|
| `src/types/analyst.ts` | **Rewrite** - New cognitive profile interface |
| `src/types/database.ts` | **Extend** - Add cognitive profile types to PersonaTraits |
| `supabase/functions/practice-session/index.ts` | **Modify** - Dual-path persona building |
| `src/components/personas/TranscriptAnalyzer.tsx` | **Modify** - New save mapping logic |
| `src/components/personas/AnalystProfileCard.tsx` | **Rewrite** - New card layout for cognitive profile |
| `src/components/personas/PersonaDetailDialog.tsx` | **Major rewrite** - New sections for cognitive profile |
| `src/components/shared/PersonaCard.tsx` | **Modify** - Updated display for cognitive profile |
| `src/lib/personaUtils.ts` | **Extend** - Dual-format parsing |

---

## Testing Checklist

1. **Extract new persona**: Upload transcript, verify cognitive profile displayed
2. **Save new persona**: Confirm all fields stored in database correctly
3. **View saved persona**: Verify PersonaDetailDialog shows all sections
4. **Practice with new persona**: Confirm AI uses cognitive profile for question generation
5. **Legacy preset personas**: Verify they still work with old trait format
6. **Edit persona**: Confirm editing cognitive profile fields works
