
# Enhanced Scoring System - Implementation Plan

## Current State Analysis

The scoring system currently has these limitations:

| Component | Current State | Problem |
|-----------|---------------|---------|
| **Score Prompt** | "Score from 0-100 based on response quality" | Vague, no rubric |
| **Sub-Scores** | `completeness`, `accuracy`, `clarity`, `conciseness` all set to same value | Redundant/fake granularity |
| **Persona Influence** | Persona traits build character but don't affect scoring | Skeptical analysts score same as friendly ones |
| **Feedback Display** | Shows score badge + overall assessment + suggestions | No clear "what to do differently" |
| **Strengths Array** | Captured but not displayed in UI | Unused in SessionDetailPage |

---

## Improvement Strategy (Using Existing Elements Only)

We will enhance the scoring by:
1. Adding a detailed rubric to the AI prompt (no schema changes)
2. Making persona traits influence scoring thresholds
3. Extracting meaningful sub-dimensions that already exist in the tool schema
4. Improving feedback display in existing UI components

---

## Implementation Details

### 1. Enhanced Scoring Rubric in Edge Function

**File:** `supabase/functions/practice-session/index.ts`

Update the `assess_response` tool schema and system prompt to provide a structured rubric:

```typescript
// NEW: Detailed scoring rubric in system prompt
const scoringRubric = `
SCORING RUBRIC (0-100):
Evaluate across these dimensions:

1. DIRECTNESS (Did they answer the actual question?)
   - 0-20: Deflected or gave non-answer
   - 21-40: Partially addressed, mostly tangential
   - 41-60: Addressed but incomplete
   - 61-80: Clear answer with minor gaps
   - 81-100: Direct, complete answer to what was asked

2. DATA SPECIFICITY (Did they use concrete numbers/examples?)
   - 0-40: No data, vague generalizations
   - 41-70: Some data but not tied to the question
   - 71-100: Specific, relevant metrics that support the answer

3. CONCISENESS (Did they stay focused?)
   - 0-40: Rambling, unfocused, or overly long
   - 41-70: Some filler but mostly on point
   - 71-100: Tight, every sentence adds value

4. CONFIDENCE (Did they sound credible?)
   - 0-40: Hedging, uncertain, defensive
   - 41-70: Adequate but not commanding
   - 71-100: Authoritative without arrogance

Your overall score should weight these appropriately for YOUR personality as an analyst.
`;
```

### 2. Persona-Adjusted Scoring

Modify the system prompt to adjust scoring based on persona traits:

```typescript
// In buildPersonaCharacter or system prompt construction
function getPersonaScoringSeverity(traits: PersonaTraits): string {
  const skepticism = traits?.skepticism || 5;
  const aggressiveness = traits?.aggressiveness || 5;
  
  if (skepticism >= 8 || aggressiveness >= 8) {
    return `You are a TOUGH grader. You rarely give scores above 85. Vague answers get 40s. You need proof.`;
  } else if (skepticism >= 5 || aggressiveness >= 5) {
    return `You are a FAIR grader. Strong answers get 75-85. Average answers get 55-70.`;
  } else {
    return `You are a SUPPORTIVE grader. You look for the positive but still identify gaps. Good effort gets 65+.`;
  }
}
```

### 3. Update Tool Schema for Sub-Dimensions

Replace redundant sub-scores with meaningful dimensions:

```typescript
// Updated assess_response tool schema
parameters: {
  type: "object",
  properties: {
    score: {
      type: "number",
      description: "Overall score 0-100 based on the rubric",
    },
    directness_score: {
      type: "number", 
      description: "0-100: Did they directly answer what was asked?",
    },
    data_score: {
      type: "number",
      description: "0-100: Did they use specific numbers and examples?",
    },
    conciseness_score: {
      type: "number",
      description: "0-100: Was the response focused without filler?",
    },
    confidence_score: {
      type: "number",
      description: "0-100: Did they sound credible and authoritative?",
    },
    topic: { /* unchanged */ },
    assessment: {
      type: "string",
      description: "2-3 sentence assessment in your voice. Start with what worked, then what didn't.",
    },
    one_thing_to_fix: {
      type: "string",
      description: "The SINGLE most important thing they should do differently next time. Be specific and actionable.",
    },
    strengths: { /* unchanged */ },
    improvements: { /* unchanged */ },
    next_question_reasoning: { /* unchanged */ },
    nextQuestion: { /* unchanged */ },
  },
  required: ["score", "directness_score", "data_score", "conciseness_score", "confidence_score", "topic", "assessment", "one_thing_to_fix", "next_question_reasoning", "nextQuestion"],
}
```

### 4. Update Database Storage

Update the `ai_feedback` JSONB to store meaningful sub-scores:

```typescript
// In session response insert
ai_feedback: {
  overall_score: result.score,
  directness: result.directness_score,
  data_usage: result.data_score,
  conciseness: result.conciseness_score,
  confidence: result.confidence_score,
  overall_assessment: result.assessment,
  one_thing_to_fix: result.one_thing_to_fix,
  suggestions: result.improvements || [],
  key_points_covered: result.strengths || [],
},
```

### 5. Enhanced Feedback Display in Practice Session

**File:** `src/pages/exec/PracticeSessionPage.tsx`

Update the feedback message rendering to show the "one thing to fix" prominently:

```typescript
// In message rendering (around line 462-472)
{
  role: "assistant",
  content: feedback.assessment,
  feedback: {
    score: feedback.score,
    assessment: feedback.assessment,
    oneThingToFix: feedback.one_thing_to_fix, // NEW
    subScores: {
      directness: feedback.directness_score,
      dataUsage: feedback.data_score,
      conciseness: feedback.conciseness_score,
      confidence: feedback.confidence_score,
    },
  },
}
```

Render with visual sub-score indicators:

```tsx
{message.feedback && (
  <div className="mt-3 p-3 bg-muted/50 rounded-lg space-y-3">
    {/* Overall score */}
    <div className="flex items-center justify-between">
      <span className="text-sm font-medium">Score</span>
      <Badge variant={message.feedback.score >= 70 ? "default" : "secondary"}>
        {message.feedback.score}%
      </Badge>
    </div>
    
    {/* Sub-dimension bars */}
    <div className="grid grid-cols-2 gap-2 text-xs">
      {Object.entries(message.feedback.subScores || {}).map(([key, value]) => (
        <div key={key} className="flex items-center gap-2">
          <span className="w-20 capitalize">{key.replace(/([A-Z])/g, ' $1')}</span>
          <Progress value={value} className="h-2 flex-1" />
          <span className="w-8 text-right">{value}</span>
        </div>
      ))}
    </div>
    
    {/* One Thing To Fix - prominent callout */}
    {message.feedback.oneThingToFix && (
      <div className="p-2 bg-amber-50 dark:bg-amber-950/20 rounded border border-amber-200 dark:border-amber-800">
        <p className="text-xs font-medium text-amber-800 dark:text-amber-200 mb-1">
          💡 One thing to try next time:
        </p>
        <p className="text-sm text-amber-900 dark:text-amber-100">
          {message.feedback.oneThingToFix}
        </p>
      </div>
    )}
  </div>
)}
```

### 6. Enhanced Session Detail View

**File:** `src/pages/exec/SessionDetailPage.tsx`

Update to show sub-dimensions and display strengths (currently unused):

```tsx
{/* Feedback - Enhanced */}
{response.score !== null && (
  <div className="ml-9 p-4 rounded-lg border bg-card space-y-3">
    <div className="flex items-center justify-between">
      <p className="text-sm font-medium">Feedback</p>
      <Badge variant={response.score >= 80 ? "default" : response.score >= 60 ? "secondary" : "destructive"}>
        Score: {response.score}%
      </Badge>
    </div>
    
    {/* Sub-dimension breakdown */}
    {response.ai_feedback?.directness !== undefined && (
      <div className="grid grid-cols-4 gap-2 text-xs">
        <div className="text-center">
          <div className="font-medium">{response.ai_feedback.directness}</div>
          <div className="text-muted-foreground">Direct</div>
        </div>
        <div className="text-center">
          <div className="font-medium">{response.ai_feedback.data_usage}</div>
          <div className="text-muted-foreground">Data</div>
        </div>
        <div className="text-center">
          <div className="font-medium">{response.ai_feedback.conciseness}</div>
          <div className="text-muted-foreground">Concise</div>
        </div>
        <div className="text-center">
          <div className="font-medium">{response.ai_feedback.confidence}</div>
          <div className="text-muted-foreground">Confidence</div>
        </div>
      </div>
    )}
    
    {/* Strengths - NOW DISPLAYED */}
    {response.ai_feedback?.key_points_covered?.length > 0 && (
      <div>
        <p className="text-xs font-medium text-green-600 dark:text-green-400 mb-1">✓ What worked:</p>
        <ul className="text-xs text-muted-foreground list-disc list-inside">
          {response.ai_feedback.key_points_covered.map((s, i) => <li key={i}>{s}</li>)}
        </ul>
      </div>
    )}
    
    {/* One Thing To Fix - Prominent */}
    {response.ai_feedback?.one_thing_to_fix && (
      <div className="p-2 bg-amber-50 dark:bg-amber-950/20 rounded text-sm">
        <span className="font-medium">💡 Try this: </span>
        {response.ai_feedback.one_thing_to_fix}
      </div>
    )}
    
    {/* Additional suggestions */}
    {response.ai_feedback?.suggestions?.length > 0 && (
      <div>
        <p className="text-xs font-medium text-muted-foreground mb-1">Other improvements:</p>
        <ul className="text-xs text-muted-foreground list-disc list-inside">
          {response.ai_feedback.suggestions.map((s, i) => <li key={i}>{s}</li>)}
        </ul>
      </div>
    )}
  </div>
)}
```

---

## Files to Modify

| File | Changes |
|------|---------|
| `supabase/functions/practice-session/index.ts` | Add scoring rubric to prompt, persona-adjusted grading, update tool schema for sub-dimensions |
| `src/pages/exec/PracticeSessionPage.tsx` | Display sub-scores and "one thing to fix" in feedback bubbles |
| `src/pages/exec/SessionDetailPage.tsx` | Show sub-dimension breakdown, display strengths, highlight "one thing to fix" |

---

## Expected Improvements

| Before | After |
|--------|-------|
| Vague "response quality" guidance | 4-dimension rubric with clear scoring bands |
| Same grading regardless of persona | Skeptical analysts grade harder, supportive ones easier |
| Redundant sub-scores (all same value) | Distinct directness/data/conciseness/confidence scores |
| Generic improvement suggestions | Single actionable "one thing to fix" |
| Strengths captured but hidden | Strengths displayed alongside improvements |
| Score badge only | Visual sub-dimension breakdown |

---

## Backward Compatibility

- Existing `session_responses.ai_feedback` JSONB schema remains compatible
- Old sessions without sub-dimensions gracefully degrade (undefined checks)
- No database migrations required
- All changes are prompt/UI improvements only
