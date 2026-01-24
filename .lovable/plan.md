
# Document Context Caching Fix Plan

## Problem Analysis

After investigation, I found the root cause of repeated document extractions:

### Root Causes

1. **No unique constraint on `material_id`**: The `document_content` table allows multiple rows per document. The current database shows **6 duplicate entries** for the same `earnings.pdf` file, created over multiple sessions.

2. **`.single()` fails with duplicates**: When the frontend (line 131-135) queries for cached content using `.single()`, it throws an error because multiple rows exist, causing the catch block to trigger a new extraction.

3. **`upsert` creates new rows**: Without a unique constraint, the edge function's `upsert` (line 282-289) inserts a new row instead of updating the existing one.

4. **No React Query caching**: The document extraction runs in a `useEffect` that fires every time the component mounts, rather than leveraging React Query's built-in caching.

---

## Solution Overview

```text
+------------------+     +------------------+     +------------------+
|  PracticeSession |     |   React Query    |     |   document_      |
|     Page         | --> |   Cache (5min)   | --> |   content DB     |
+------------------+     +------------------+     +------------------+
        |                        |                        |
        |   1. Check RQ cache    |                        |
        |----------------------->|                        |
        |                        |   2. If stale/miss,    |
        |                        |      query DB          |
        |                        |----------------------->|
        |                        |                        |
        |                        |   3. Return cached     |
        |                        |      summary if exists |
        |                        |<-----------------------|
        |                        |                        |
        |   4. Only call edge    |                        |
        |      function if no    |                        |
        |      DB cache exists   |                        |
        +------------------+     +------------------+     +------------------+
```

---

## Implementation Plan

### Phase 1: Database Fix (Migration)

**Add unique constraint on `material_id` and clean up duplicates**

```sql
-- Delete duplicate entries, keeping only the most recent one per material_id
DELETE FROM document_content a
USING document_content b
WHERE a.material_id = b.material_id
  AND a.created_at < b.created_at;

-- Add unique constraint to prevent future duplicates
ALTER TABLE document_content 
ADD CONSTRAINT document_content_material_id_unique UNIQUE (material_id);
```

This ensures:
- Only one cached entry per document
- `upsert` operations work correctly with conflict resolution

---

### Phase 2: Edge Function Update

**File: `supabase/functions/extract-document/index.ts`**

1. Use `.maybeSingle()` instead of `.single()` to handle both zero and one result
2. Add explicit `onConflict` to the upsert operation for safety

```typescript
// Change cache check query
const { data: existingContent } = await supabase
  .from("document_content")
  .select("*")
  .eq("material_id", materialId)
  .maybeSingle();  // <- Changed from .single()

// Add onConflict to upsert
const { error: upsertError } = await supabase
  .from("document_content")
  .upsert({
    material_id: materialId,
    extracted_text: extractedText.slice(0, 500000),
    summary,
    token_count: tokenCount,
  }, {
    onConflict: 'material_id'  // <- Explicit conflict target
  });
```

---

### Phase 3: Frontend Refactor

**File: `src/pages/exec/PracticeSessionPage.tsx`**

Replace the `useEffect` extraction logic with a proper React Query hook that:

1. **Caches aggressively**: Uses React Query with `staleTime: Infinity` so cached data never refetches during the session
2. **Checks DB first**: Queries `document_content` table directly
3. **Only calls edge function if truly needed**: Only invokes extraction when no cached summary exists

```typescript
// New hook for document context
const { data: documentContext, isLoading: isFetchingDocContext } = useQuery({
  queryKey: ["document-context", eventId],
  queryFn: async () => {
    if (!eventMaterials || eventMaterials.length === 0) return "";
    
    const summaries: string[] = [];
    
    for (const material of eventMaterials) {
      // Check for cached content using maybeSingle
      const { data: cached } = await supabase
        .from("document_content")
        .select("summary")
        .eq("material_id", material.id)
        .maybeSingle();
      
      if (cached?.summary && !cached.summary.startsWith("EXTRACTION_FAILED")) {
        summaries.push(`## ${material.name}\n${cached.summary}`);
      } else {
        // Only call edge function if no valid cache exists
        const response = await supabase.functions.invoke("extract-document", {
          body: { materialId: material.id },
        });
        
        if (response.data?.summary) {
          summaries.push(`## ${material.name}\n${response.data.summary}`);
        }
      }
    }
    
    return summaries.join("\n\n---\n\n").slice(0, 80000);
  },
  enabled: !!eventMaterials && eventMaterials.length > 0,
  staleTime: Infinity,  // Never refetch during session
  gcTime: 1000 * 60 * 30,  // Keep in cache for 30 minutes
});
```

Key improvements:
- **React Query caching**: Prevents re-running on component remount
- **`staleTime: Infinity`**: Once fetched, data is never considered stale
- **Proper loading state**: `isFetchingDocContext` only true during actual data fetching
- **`maybeSingle()` usage**: Handles 0 or 1 result gracefully

---

### Phase 4: UX Improvements

1. **Change loading message**: Replace "Extracting document context..." with:
   - "Loading document context..." when checking cache
   - "Preparing document analysis (first time only)..." when actually extracting

2. **Remove redundant state**: Replace `isExtractingDocs` and `documentContext` state with React Query's built-in `data` and `isLoading`

3. **Dependency fix**: Ensure `generateInitialQuestion` waits for `documentContext` properly using React Query's `enabled` pattern

---

## Files to Modify

| File | Changes |
|------|---------|
| Database migration | Add unique constraint, clean duplicates |
| `supabase/functions/extract-document/index.ts` | Use `maybeSingle()`, add `onConflict` |
| `src/pages/exec/PracticeSessionPage.tsx` | Replace `useEffect` with React Query hook, update loading UI |

---

## Expected Behavior After Fix

1. **First session with a document**: 
   - Shows "Preparing document analysis (first time only)..."
   - Calls edge function to extract and cache
   - Stores in `document_content` table

2. **Subsequent sessions with same document**:
   - Shows "Loading document context..." briefly (DB query only)
   - Returns cached summary from database in ~200ms
   - **No edge function call, no AI summarization**

3. **Different document selected**:
   - Triggers new extraction only for that document
   - Cache remains for previously extracted documents
