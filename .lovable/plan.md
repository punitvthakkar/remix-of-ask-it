
# Plan: Document-Grounded AI Question Generation

## Summary

Transform the practice session from generating generic AI questions to generating **context-aware questions** based on:
1. **Company documents** (earnings decks, investor materials, financial data)
2. **Analyst persona traits** (behavioral profile)
3. **Analyst's actual past questions** (extracted from transcripts)

**AI Model**: GPT-5.2 via Lovable AI Gateway (50,000 token context window)

---

## Current State vs. Target State

```text
CURRENT FLOW:
+------------------+     +-------------------+     +-------------------+
|  Executive picks |     | Edge function     |     | AI generates      |
|  persona only    | --> | sends persona     | --> | GENERIC question  |
|                  |     | traits ONLY       |     | (no company data) |
+------------------+     +-------------------+     +-------------------+

TARGET FLOW:
+------------------+     +-------------------+     +-------------------+
|  Executive picks |     | Edge function     |     | AI generates      |
|  persona + event | --> | sends:            | --> | GROUNDED question |
|                  |     | - Document text   |     | referencing actual|
|                  |     | - Persona traits  |     | company metrics   |
|                  |     | - Past questions  |     | in persona's voice|
+------------------+     +-------------------+     +-------------------+
```

---

## Implementation Steps

### Step 1: Add Event Selection to Practice Flow

**File**: `src/pages/exec/PracticeModePage.tsx`

Add a third step where executives pick which **event** they want to practice for. This links the session to uploaded materials.

- Add event selector dropdown after persona selection
- Query upcoming events that have materials attached
- Pass `eventId` to the session page URL

---

### Step 2: Store Extracted Document Content

**Database Changes**:

Create a new table `document_content` to cache extracted text:

```sql
CREATE TABLE document_content (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  material_id UUID REFERENCES event_materials(id) ON DELETE CASCADE,
  extracted_text TEXT NOT NULL,
  token_count INTEGER,
  created_at TIMESTAMPTZ DEFAULT now()
);
```

This avoids re-extracting PDFs on every practice session.

---

### Step 3: Store Analyst Past Questions

**Database Changes**:

Add a column to `personas` to store sample questions extracted from transcripts:

```sql
ALTER TABLE personas 
ADD COLUMN sample_questions JSONB DEFAULT '[]';
```

This stores an array of actual questions the analyst asked (extracted during transcript analysis).

---

### Step 4: Update Transcript Analyzer to Extract Questions

**File**: `supabase/functions/analyze-transcript/index.ts`

Modify the AI prompt to also extract the **exact questions** each analyst asked:

- Add to output schema: `sampleQuestions: string[]` (3-5 verbatim questions)
- These become the "voice reference" for question generation

**File**: `src/components/personas/TranscriptAnalyzer.tsx`

When saving a persona, also save the extracted `sampleQuestions` to the new column.

---

### Step 5: Create Document Extraction Edge Function

**New file**: `supabase/functions/extract-document/index.ts`

Purpose: Extract and summarize document content for the AI context window.

Process:
1. Receive `materialId` and file URL
2. Download file from Supabase storage
3. Extract text (PDF support using a library)
4. Use GPT-5.2 to create a **dense summary** focusing on:
   - Key financial metrics and changes
   - Forward guidance and targets
   - Risk factors and challenges
   - Strategic initiatives
5. Store extracted summary in `document_content` table
6. Return summary (max ~20,000 tokens to leave room for prompt)

---

### Step 6: Update Practice Session Edge Function

**File**: `supabase/functions/practice-session/index.ts`

Major changes:

1. **Accept new parameters**: `eventId`, `documentContext`, `sampleQuestions`

2. **Switch to GPT-5.2**:
   ```typescript
   model: "openai/gpt-5.2"
   ```

3. **Enhanced system prompt** incorporating:
   - Persona behavioral traits (existing)
   - Company document context (new, up to 40K tokens)
   - Sample questions as "voice reference" (new)

4. **New prompt structure**:
   ```text
   You are [Analyst Name] from [Firm], an investor analyst with these traits:
   - Aggressiveness: X/10
   - Skepticism: X/10
   - Focus areas: [areas]
   - Communication style: [style]
   
   REFERENCE: Here are actual questions you have asked in the past:
   1. "[verbatim question 1]"
   2. "[verbatim question 2]"
   3. "[verbatim question 3]"
   
   embody this style of framing your thoughts to pose your questions.
   
   COMPANY CONTEXT (from their investor materials):
   [<20,000 tokens of document summary]
   
   Generate a question that:
   - References SPECIFIC numbers from the documents
   - Matches your past questioning style
   - Probes based on your focus areas
   - Reflects your aggressiveness level
   ```

---

### Step 7: Update Frontend Session Page

**File**: `src/pages/exec/PracticeSessionPage.tsx`

1. Read `eventId` from URL parameters
2. Fetch event materials and their extracted content
3. Fetch persona's `sample_questions`
4. Pass all context to the edge function when starting/continuing session

---

## Data Flow Diagram

```text
+-------------------+
|  IR Team uploads  |
|  earnings deck    |
+--------+----------+
         |
         v
+-------------------+      +---------------------+
| extract-document  | ---> | document_content    |
| edge function     |      | (extracted summary) |
+-------------------+      +---------------------+
                                    |
                                    |
+-------------------+               |
|  IR Team uploads  |               |
|  transcript       |               |
+--------+----------+               |
         |                          |
         v                          |
+-------------------+               |
| analyze-transcript| --> personas.sample_questions
| edge function     |               |
+-------------------+               |
                                    |
                                    v
                           +-------------------+
                           | practice-session  |
                           | edge function     | <-- GPT-5.2
                           | (combines all)    |     50K context
                           +-------------------+
                                    |
                                    v
                           +-------------------+
                           | Grounded question |
                           | in analyst voice  |
                           +-------------------+
```

---

## Technical Details

### GPT-5.2 Configuration
- Model: `openai/gpt-5.2` (via Lovable AI Gateway)
- Context allocation:
  - System prompt: ~500 tokens
  - Document summary: ~20,000 tokens
  - Sample questions: ~500 tokens
  - Conversation history: ~8,000 tokens
  - Response: ~1,000 tokens

### Document Processing Strategy
- Extract full text from PDFs
- Use GPT-5.2 to create information-dense summary
- Focus on extractable facts: numbers, percentages, guidance, risks
- Store both raw text and summary for flexibility

---

## Files to Create
1. `supabase/functions/extract-document/index.ts` - Document extraction and summarization

## Files to Modify
1. `src/pages/exec/PracticeModePage.tsx` - Add event selection step
2. `src/pages/exec/PracticeSessionPage.tsx` - Pass document context to edge function
3. `supabase/functions/practice-session/index.ts` - Enhanced prompt with GPT-5.2
4. `supabase/functions/analyze-transcript/index.ts` - Extract sample questions
5. `src/components/personas/TranscriptAnalyzer.tsx` - Save sample questions

## Database Changes
1. New table: `document_content`
2. New column: `personas.sample_questions`
