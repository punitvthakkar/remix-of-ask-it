
# Fix: Practice Session Conversation View Issues

## Problem Summary

Three distinct bugs in the practice session conversation view:

1. **Window focus causes messages to disappear/reload** - When user tabs away and returns, questions vanish briefly, show loading, then reappear
2. **Audio continues after exiting chat** - If user leaves before TTS loads, audio still plays after navigation
3. **First question always uses female voice** - Gender detection is async and completes after first question is spoken

---

## Root Cause Analysis

### Issue 1: Window Focus Refetch

React Query's default behavior is `refetchOnWindowFocus: true`. The document-context query has `staleTime: Infinity` but no explicit `refetchOnWindowFocus: false`. When window regains focus:

```text
Window regains focus
      ↓
React Query checks document-context query
      ↓
refetchOnWindowFocus: true (default) triggers refetch
      ↓
isExtractingDocs becomes true
      ↓
UI shows loading state, messages temporarily hidden/obscured
```

### Issue 2: Audio Plays After Exit

The component has cleanup for speech recognition but **NOT** for TTS:

```typescript
// Existing cleanup (lines 564-571)
useEffect(() => {
  return () => {
    if (recognitionRef.current) {
      recognitionRef.current.stop();  // ✓ Speech recognition cleaned up
    }
  };
}, []);

// Missing: TTS cleanup
// stop() function from useTTS is never called on unmount
```

The TTS request is made, user navigates away, but the fetch continues. When audio arrives, it plays because the Audio object still exists.

### Issue 3: First Question Gender Mismatch

The timing sequence creates a race condition:

```text
1. Component mounts
2. detectedGender initialized to "female" (line 81)
3. Persona query starts fetching
4. Persona query completes → triggers gender detection useEffect
5. Session ID is created → triggers generateInitialQuestion
6. generateInitialQuestion uses detectedGender ("female") ← WRONG
7. Gender detection API returns → detectedGender set to "male" ← TOO LATE
8. Second question uses correct gender
```

---

## Solution

### Fix 1: Disable Window Focus Refetch

Add `refetchOnWindowFocus: false` to all queries in the practice session to prevent refetching when window regains focus.

**File:** `src/pages/exec/PracticeSessionPage.tsx`

```typescript
// For document-context query (line 216-254)
const { data: documentContext = "", isLoading: isExtractingDocs } = useQuery({
  queryKey: ["document-context", eventId, eventMaterials?.map(m => m.id).join(",")],
  queryFn: async () => { ... },
  enabled: !!eventMaterials && eventMaterials.length > 0,
  staleTime: Infinity,
  gcTime: 1000 * 60 * 30,
  refetchOnWindowFocus: false,  // ADD THIS
});

// Also add to persona query (line 137-157)
// And event-materials query (line 200-213)
// And practice-questions query (line 182-197)
```

### Fix 2: Stop TTS on Component Unmount

Add a cleanup useEffect that calls the `stop()` function from the TTS hook when the component unmounts.

**File:** `src/pages/exec/PracticeSessionPage.tsx`

```typescript
// Add new cleanup effect after existing recognition cleanup
useEffect(() => {
  return () => {
    // Stop any playing/loading TTS audio when leaving the page
    stop();
  };
}, [stop]);
```

This ensures:
- Pending TTS fetch requests are aborted (via AbortController)
- Any playing audio is stopped immediately
- Loading/playing states are reset

### Fix 3: Wait for Gender Detection Before First Question

Ensure the initial question generation waits until gender detection has completed. Two approaches:

**Option A: Track gender detection loading state (Recommended)**

```typescript
// Add state to track if gender detection is complete
const [isGenderDetected, setIsGenderDetected] = useState(false);

// Modify gender detection effect
useEffect(() => {
  const detectGender = async () => {
    if (!persona?.name) return;
    
    try {
      const response = await supabase.functions.invoke("detect-gender", {
        body: { name: persona.name },
      });
      
      if (response.data?.gender) {
        setDetectedGender(response.data.gender);
      }
    } catch (error) {
      console.warn("Failed to detect gender, using fallback:", error);
      setDetectedGender("female");
    } finally {
      setIsGenderDetected(true);  // Mark as complete
    }
  };
  
  detectGender();
}, [persona?.name]);

// Modify initial question trigger to wait for gender
useEffect(() => {
  if (persona && sessionId && messages.length === 0 && !isExtractingDocs && isGenderDetected) {
    generateInitialQuestion();
  }
}, [persona, sessionId, isExtractingDocs, isGenderDetected]);
```

This ensures `generateInitialQuestion` only runs after:
1. Persona is loaded
2. Session is created
3. Documents are extracted
4. Gender is detected

---

## Implementation Summary

| Issue | Fix | Lines Affected |
|-------|-----|----------------|
| Window focus refetch | Add `refetchOnWindowFocus: false` to all queries | ~137, ~182, ~200, ~216 |
| Audio after exit | Add cleanup useEffect calling `stop()` | Add after line 571 |
| First question gender | Track `isGenderDetected` state, wait in trigger | ~81, ~160-180, ~335-339 |

---

## Technical Notes

1. **No breaking changes** - All fixes are additive or modify existing behavior minimally

2. **Performance impact** - Negligible; we're preventing unnecessary refetches and adding a single boolean check

3. **Edge case: Gender detection failure** - The `finally` block ensures `isGenderDetected` is always set, so even if detection fails, the session proceeds with fallback

4. **Edge case: User exits during TTS loading** - The AbortController in useTTS already handles this; calling `stop()` on unmount triggers the abort

5. **Voice-only mode compatibility** - All fixes work seamlessly with voice-only mode since they operate at the correct lifecycle points
