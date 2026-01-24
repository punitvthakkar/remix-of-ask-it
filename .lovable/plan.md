

# Bug Fix Plan: Progress Dashboard, Document Caching, and Input Stability

## Summary of Issues

Based on my investigation, I've identified three distinct problems:

### Issue 1: Document Context Re-Extraction
**Root Cause**: The frontend correctly checks the cache first, but the UI shows "Extracting document context..." every session, which is misleading. The actual extraction IS cached properly via the `document_content` table, but the loading indicator appears while the *cache lookup* happens, making it seem like re-extraction is occurring.

**Evidence**: The code at `PracticeSessionPage.tsx:131-139` does check for cached summaries first. However, the `isExtractingDocs` state is set to `true` before the cache check completes, causing the loading indicator to flash even when content is cached.

### Issue 2: Progress Dashboard Non-Functional
**Root Causes**:
1. **Sessions not clickable**: The session cards in "Recent Sessions" have a `ChevronRight` icon suggesting navigation, but no `onClick` handler or navigation logic exists. There's also no session detail page route defined.
2. **Topic Mastery showing empty**: The query at `ProgressPage.tsx:89-97` filters by `question_id IS NOT NULL`, but all session responses from the AI-generated questions have `question_id = NULL` because they're dynamically generated, not linked to the `questions` table.
3. **Overall score showing 0%**: When a session ends (`endSession`), only `status` and `completed_at` are updated. The `overall_score` is never calculated from the response scores.
4. **React ref warnings**: The console shows `Badge` and `ProgressRing` components cannot receive refs, but they're being used in a context that passes refs.

### Issue 3: CEO Input Text Disappearing
**Root Cause**: The speech recognition's `onresult` handler at `PracticeSessionPage.tsx:325-330` uses `setInput(transcript)` which replaces the entire input. When `interimResults: true`, partial results reset the text repeatedly. Additionally, the recognition may restart or fire in ways that clear previously typed content.

---

## Implementation Plan

### Phase 1: Fix Document Extraction Feedback (Quick Win)

**File: `src/pages/exec/PracticeSessionPage.tsx`**

1. Rename the loading state to be more accurate: `isFetchingDocContext` instead of `isExtractingDocs`
2. Update the loading message to distinguish between "Checking document cache..." and "Extracting document context..." 
3. Only show the extraction message when actually calling the edge function, not during cache lookup

### Phase 2: Fix Progress Dashboard Functionality

**A. Calculate Overall Score on Session End**

**File: `src/pages/exec/PracticeSessionPage.tsx`**

Modify `endSession()` to:
1. Query all `session_responses` for this session
2. Calculate average score from all responses
3. Calculate duration from session start to now
4. Update the session with `overall_score` and `duration_seconds`

```text
Pseudocode:
1. Fetch all responses for sessionId
2. Calculate average: sum(scores) / count
3. Calculate duration: now() - session.created_at
4. Update practice_sessions with overall_score, duration_seconds, status, completed_at
```

**B. Extract Topics from AI-Generated Questions**

**File: `supabase/functions/practice-session/index.ts`**

Modify the AI response tool to include a `topic` field. The AI should classify each question into one of the predefined topic categories.

**File: Database Migration**

Add a `topic` column to `session_responses` table to store the AI-inferred topic for each question.

**File: `src/pages/exec/ProgressPage.tsx`**

Update the topic progress query to read topics directly from `session_responses.topic` instead of joining through `question_id`.

**C. Make Sessions Clickable with Detail View**

Create a simple session detail page that shows:
- Session summary (score, duration, persona)
- Transcript of all Q&A exchanges with per-question scores
- Strengths/improvements summary

**Files to create/modify:**
1. Create `src/pages/exec/SessionDetailPage.tsx`
2. Add route `/exec/progress/:sessionId` in `App.tsx`
3. Add `onClick` handler to session cards in `ProgressPage.tsx`

**D. Fix React Ref Warnings**

**File: `src/components/ui/badge.tsx`**

Wrap Badge with `React.forwardRef` to properly handle refs.

**File: `src/components/shared/ProgressRing.tsx`**

Wrap ProgressRing with `React.forwardRef` to properly handle refs.

### Phase 3: Fix Input Text Disappearing

**File: `src/pages/exec/PracticeSessionPage.tsx`**

1. Store the recognition instance in a ref so it can be properly controlled
2. Use `interimResults: false` to only capture final results (prevents overwriting)
3. Append transcribed text to existing input instead of replacing it
4. Stop recognition properly when the user clicks the stop button
5. Add a visual indicator showing whether the mic is actively listening

```text
Improved approach:
- recognition.interimResults = false (only capture completed speech)
- On result: setInput(prev => prev + " " + transcript.trim())
- Store recognition in a ref to control its lifecycle
- Properly stop/cleanup on component unmount
```

---

## Technical Details

### Database Migration Required

```sql
-- Add topic column to session_responses for AI-classified topics
ALTER TABLE session_responses 
ADD COLUMN topic TEXT;
```

### Edge Function Changes

Modify the `assess_response` tool schema to require a `topic` field:
```json
{
  "topic": {
    "type": "string",
    "enum": ["guidance", "margins", "growth", "capital_allocation", "competitive", "regulatory", "esg", "macro", "strategy", "other"],
    "description": "The primary topic category of this question"
  }
}
```

Save this topic when inserting into `session_responses`.

### New Session Detail Page Structure

```text
SessionDetailPage
├── Header (back button, session date, persona avatar/name)
├── Summary Card
│   ├── Overall Score (large progress ring)
│   ├── Duration
│   └── Questions Answered
├── Transcript Section
│   └── For each response:
│       ├── Question bubble (with topic badge)
│       ├── User response bubble
│       └── Feedback (score badge, assessment, improvements)
```

---

## Files to Modify

| File | Changes |
|------|---------|
| `src/pages/exec/PracticeSessionPage.tsx` | Fix doc loading indicator, fix voice input, calculate overall score on end |
| `src/pages/exec/ProgressPage.tsx` | Update topic query, add session click handlers |
| `src/pages/exec/SessionDetailPage.tsx` | **NEW** - Session detail view |
| `src/App.tsx` | Add route for session detail |
| `src/components/ui/badge.tsx` | Add forwardRef |
| `src/components/shared/ProgressRing.tsx` | Add forwardRef |
| `supabase/functions/practice-session/index.ts` | Add topic classification to AI output |
| Database migration | Add `topic` column to `session_responses` |

---

## Priority Order

1. **High Priority**: Fix voice input (Issue 3) - blocks core user experience
2. **High Priority**: Calculate overall score on session end - shows 0% everywhere
3. **Medium Priority**: Add topic classification to AI questions - enables topic mastery
4. **Medium Priority**: Make sessions clickable with detail page - improves UX
5. **Low Priority**: Fix document loading indicator - cosmetic improvement
6. **Low Priority**: Fix React ref warnings - console cleanup

