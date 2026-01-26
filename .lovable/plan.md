
# Speed Up First Practice Session Interaction

## Problem Analysis

When a user starts a practice session, they must wait for:
1. **Document extraction** (10-30s if not cached): Download PDF → extract text → send to AI for summarization → store in database
2. **Initial question generation** (2-5s): AI generates persona-specific opening question grounded in the document

This creates a poor UX where the user sees a loading spinner for 15-35 seconds before the analyst asks the first question.

## Root Cause

The document extraction is **lazy-loaded** - it only happens when the user enters the practice session. The architecture already has caching (`document_content` table), but the cache is populated on-demand rather than proactively.

## Solution: Pre-Extract Documents When Materials Are Uploaded

The key insight is that documents rarely change after upload. We should extract and cache document content **at upload time** rather than at practice session start time.

### Implementation Strategy

```
CURRENT FLOW (slow):
┌────────────────┐    ┌─────────────────────┐    ┌──────────────────┐
│ User uploads   │ -> │ User starts session │ -> │ Wait for extract │
│ document       │    │                     │    │ + AI summary     │
│                │    │ (shows loading)     │    │ (15-35 seconds)  │
└────────────────┘    └─────────────────────┘    └──────────────────┘

IMPROVED FLOW (fast):
┌────────────────┐    ┌────────────────────────┐
│ User uploads   │ -> │ Background extraction  │  (async, no waiting)
│ document       │    │ + AI summary           │
└────────────────┘    └────────────────────────┘
                              ↓
┌─────────────────────┐    ┌──────────────────┐
│ User starts session │ -> │ Cache hit!       │  (instant)
│                     │    │ Generate question│  (2-5 seconds)
└─────────────────────┘    └──────────────────┘
```

---

## Step 1: Trigger Extraction on Document Upload

**File:** `src/pages/ir/CreateEventPage.tsx` (or wherever materials are uploaded)

When a document is uploaded to an event, fire-and-forget a call to `extract-document` to pre-populate the cache:

```typescript
// After successful upload, trigger background extraction
supabase.functions.invoke("extract-document", {
  body: { materialId: newMaterial.id }
}).catch(err => console.warn("Background extraction failed:", err));
// Don't await - let it run in background
```

**Also add to:** `EventDetailPage.tsx` (if materials can be added there)

---

## Step 2: Add Visual Feedback for Extraction Status

Show a subtle indicator in the event materials list showing extraction status:

```typescript
// In material list, query document_content to check status
const { data: extractionStatus } = useQuery({
  queryKey: ["extraction-status", material.id],
  queryFn: async () => {
    const { data } = await supabase
      .from("document_content")
      .select("id, summary")
      .eq("material_id", material.id)
      .maybeSingle();
    return data ? (data.summary?.startsWith("EXTRACTION_FAILED") ? "failed" : "ready") : "pending";
  }
});

// Show: ✓ Ready | ⏳ Processing | ⚠ Failed
```

---

## Step 3: Improve Loading UX in PracticeSessionPage

While we pre-extract documents, there may still be edge cases (new uploads, failed extractions). Improve the waiting experience:

1. **Show what's happening** during document loading
2. **Start TTS and mic initialization** in parallel with document loading
3. **Use streaming** for the initial question (if possible)

```typescript
// Instead of generic "Loading..." show:
{isExtractingDocs && (
  <div className="flex items-center gap-2 text-muted-foreground">
    <FileText className="h-4 w-4 animate-pulse" />
    <span>Reading investor materials...</span>
  </div>
)}
{isLoading && !isExtractingDocs && (
  <div className="flex items-center gap-2 text-muted-foreground">
    <Sparkles className="h-4 w-4 animate-pulse" />
    <span>{persona?.name} is preparing their first question...</span>
  </div>
)}
```

---

## Step 4: Add Pre-Warm on Practice Mode Page

When user selects an event in `PracticeModePage`, start extraction in background before they even click "Start":

```typescript
// In PracticeModePage, when event is selected:
useEffect(() => {
  if (selectedEvent) {
    // Pre-warm: fetch materials and trigger extraction for any not cached
    const prewarm = async () => {
      const { data: materials } = await supabase
        .from("event_materials")
        .select("id")
        .eq("event_id", selectedEvent);
      
      for (const m of materials || []) {
        // Check if already cached
        const { data: cached } = await supabase
          .from("document_content")
          .select("id")
          .eq("material_id", m.id)
          .maybeSingle();
        
        if (!cached) {
          // Fire and forget
          supabase.functions.invoke("extract-document", {
            body: { materialId: m.id }
          }).catch(() => {});
        }
      }
    };
    prewarm();
  }
}, [selectedEvent]);
```

---

## Files to Modify

| File | Change |
|------|--------|
| `src/pages/ir/CreateEventPage.tsx` | Trigger background extraction on upload |
| `src/pages/ir/EventDetailPage.tsx` | Trigger background extraction if materials added here |
| `src/pages/exec/PracticeModePage.tsx` | Pre-warm extraction when event selected |
| `src/pages/exec/PracticeSessionPage.tsx` | Improve loading UX with contextual messages |

---

## Expected Outcome

| Scenario | Before | After |
|----------|--------|-------|
| First session with new document | 15-35 seconds wait | 15-35s (but happens during upload, not session start) |
| Session with pre-extracted docs | 2-5 seconds | 2-5 seconds (unchanged, already fast) |
| Session after selecting event | 15-35 seconds | ~2-5 seconds (pre-warmed during selection) |

**Result:** Most users will experience near-instant session starts because documents are already processed.

---

## Technical Notes

1. **Edge function timeout**: The `extract-document` function may take up to 30 seconds for large PDFs. Fire-and-forget calls from the frontend are fine - the edge function will complete independently.

2. **Rate limiting**: Pre-warming multiple documents at once could hit rate limits. Consider adding a small delay between calls:
   ```typescript
   for (const m of materials) {
     await new Promise(r => setTimeout(r, 500));
     supabase.functions.invoke(...)
   }
   ```

3. **Error handling**: Pre-warm failures are non-critical. The session page already handles missing cache gracefully by extracting on-demand.
