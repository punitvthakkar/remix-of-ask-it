

# Fix PDF Text Extraction in Edge Function

## Problem Analysis

The `extract-document` edge function uses a naive regex-based PDF parser that **completely fails** to extract actual document content. Here's what's happening:

**Current Broken Flow:**
1. PDF is downloaded from Supabase Storage
2. The `extractTextFromPdf` function tries to find text using regex patterns:
   - Looks for `stream...endstream` blocks
   - Searches for `BT...ET` text operators
   - Falls back to matching any ASCII characters 20+ chars long
3. Modern PDFs use **compressed streams** (FlateDecode/zlib) which appear as binary gibberish
4. The fallback captures **PDF metadata and XMP blocks** instead of actual content
5. GPT-5.2 receives garbage like `/CreationDate`, `<rdf:RDF>`, and binary fragments
6. GPT correctly identifies it cannot extract financial data and says so in the summary

**Evidence from Database:**
```
extracted_preview: !22222222... /CreationDate(D:20251119115724+01'00') 
                   <rdf:RDF xmlns:rdf="..."><pdf:Producer>Microsoft Word 2019...

summary_preview: "I can't analyze the actual financial content...it's PDF/XMP metadata 
                  and binary header fragments, not the readable body text"
```

---

## Solution

Replace the broken regex parser with **`pdfjs-serverless`** - a library specifically designed for Deno/edge environments that properly handles:
- Compressed streams (FlateDecode)
- Font encoding and Unicode mapping
- Multi-page documents
- Text positioning and ordering

---

## Implementation Steps

### Step 1: Rewrite PDF Extraction Function

Replace the entire `extractTextFromPdf` function in `supabase/functions/extract-document/index.ts` with a proper implementation using `pdfjs-serverless`:

```typescript
import { getDocument } from "https://esm.sh/pdfjs-serverless@0.5.1";

async function extractTextFromPdf(pdfArrayBuffer: ArrayBuffer): Promise<string> {
  const data = new Uint8Array(pdfArrayBuffer);
  const doc = await getDocument({ data, useSystemFonts: true }).promise;
  
  const textParts: string[] = [];
  
  for (let i = 1; i <= doc.numPages; i++) {
    const page = await doc.getPage(i);
    const textContent = await page.getTextContent();
    const pageText = textContent.items
      .map((item: any) => item.str)
      .join(' ');
    textParts.push(pageText);
  }
  
  return textParts.join('\n\n');
}
```

### Step 2: Add Error Handling for Edge Cases

Handle PDFs that are:
- Password protected
- Image-only (scanned documents)
- Corrupted

```typescript
async function extractTextFromPdf(pdfArrayBuffer: ArrayBuffer): Promise<string> {
  try {
    const data = new Uint8Array(pdfArrayBuffer);
    const doc = await getDocument({ data, useSystemFonts: true }).promise;
    
    const textParts: string[] = [];
    const totalPages = Math.min(doc.numPages, 50); // Limit to 50 pages
    
    for (let i = 1; i <= totalPages; i++) {
      const page = await doc.getPage(i);
      const textContent = await page.getTextContent();
      const pageText = textContent.items
        .filter((item: any) => item.str && item.str.trim())
        .map((item: any) => item.str)
        .join(' ');
      
      if (pageText.trim()) {
        textParts.push(`[Page ${i}]\n${pageText}`);
      }
    }
    
    const result = textParts.join('\n\n');
    
    if (result.trim().length < 100) {
      throw new Error("PDF appears to be image-based or contains no extractable text");
    }
    
    return result;
  } catch (error) {
    console.error("PDF extraction error:", error);
    throw new Error(`Failed to extract PDF text: ${error.message}`);
  }
}
```

### Step 3: Update Edge Function Entry Point

Update the main handler to properly report extraction failures:

```typescript
// In the main serve() handler, after extraction attempt:
if (!extractedText || extractedText.trim().length < 100) {
  // Store the failure in database so we don't retry repeatedly
  await supabase
    .from("document_content")
    .upsert({
      material_id: materialId,
      extracted_text: "",
      summary: "EXTRACTION_FAILED: Could not extract readable text. The PDF may be image-based, encrypted, or corrupted.",
      token_count: 0,
    });

  return new Response(
    JSON.stringify({ 
      error: "Could not extract readable text from document",
      extractedText: "",
      summary: ""
    }),
    { status: 200, headers: { ...corsHeaders, "Content-Type": "application/json" } }
  );
}
```

### Step 4: Clear Corrupted Cache Data

Run a database cleanup to remove the garbage data that was stored:

```sql
DELETE FROM document_content 
WHERE summary LIKE '%I can''t analyze the actual%' 
   OR summary LIKE '%PDF/XMP metadata%'
   OR extracted_text LIKE '%22222222%';
```

### Step 5: Deploy and Test

1. Deploy the updated edge function
2. Clear the cached garbage data from `document_content`
3. Re-upload or force-refresh a PDF document
4. Start a new practice session and verify the questions reference actual document content

---

## Technical Details

**Library Choice: `pdfjs-serverless`**
- Version: 0.5.1 (latest stable)
- Import: `https://esm.sh/pdfjs-serverless@0.5.1`
- Specifically designed for serverless environments (no worker threads required)
- Based on Mozilla's pdf.js with adaptations for edge runtimes

**Why the Original Approach Failed:**
1. PDF text is stored in **compressed streams** using FlateDecode (zlib)
2. Raw regex cannot decompress zlib-encoded data
3. The fallback regex matched metadata blocks that happen to be uncompressed
4. Result: XMP metadata, font definitions, and binary fragments instead of document text

**Performance Considerations:**
- Page limit: 50 pages max to prevent timeouts
- Character limit: 80,000 chars before truncation for AI input
- Token estimation: ~4 chars per token
- remove unimportant data like disclaimers etc before sending to AI

---

## Files to Modify

| File | Change |
|------|--------|
| `supabase/functions/extract-document/index.ts` | Replace PDF extraction with pdfjs-serverless |
| Database: `document_content` table | Delete corrupted cached entries |


# Solve the issue of no reference data for pregenerated personas

pregenerated personas don't have any reference questions from their past, have no supporting evidence that custom personas get from their past transcripts. so this information needs to be added based on the personality for all pregenerated personas as well.
