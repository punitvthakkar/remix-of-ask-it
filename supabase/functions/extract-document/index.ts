import { serve } from "https://deno.land/std@0.168.0/http/server.ts";
import { createClient } from "https://esm.sh/@supabase/supabase-js@2";
import { getDocument } from "https://esm.sh/pdfjs-serverless";

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
};

const SUMMARIZATION_PROMPT = `You are an expert financial analyst. Analyze this document and create a comprehensive, information-dense summary for investor Q&A preparation.

EXTRACTION REQUIREMENTS:
1. KEY FINANCIAL METRICS - Extract ALL specific numbers:
   - Revenue figures and growth rates (YoY, QoQ)
   - Margin percentages (gross, operating, net)
   - EPS (actual vs consensus)
   - Cash flow and balance sheet highlights
   - Segment breakdowns with specific numbers

2. FORWARD GUIDANCE - Capture exact figures:
   - Revenue guidance ranges
   - Margin targets
   - CapEx plans
   - Headcount projections
   - Any specific commitments made

3. STRATEGIC INITIATIVES:
   - New products/services announced
   - Market expansion plans
   - M&A activity or mentions
   - R&D investments
   - Partnerships announced

4. RISK FACTORS & CHALLENGES:
   - Supply chain issues
   - Competitive pressures
   - Regulatory concerns
   - Macroeconomic headwinds
   - Specific concerns management addressed

5. MANAGEMENT COMMENTARY HIGHLIGHTS:
   - Key quotes with attribution
   - Tone indicators (confident, cautious, defensive)
   - Areas where management was evasive or vague
   - Unexpected disclosures

FORMAT: Structure the output with clear headers and bullet points. Include page/section references where possible. Be exhaustive - include every specific number, percentage, and date mentioned.

IMPORTANT: Skip any legal disclaimers, boilerplate language, safe harbor statements, and copyright notices. Focus only on substantive financial and strategic content.

CRITICAL: This summary will be used by AI to generate realistic investor questions. Include enough detail that specific, probing questions can be formed. Do NOT omit any financial data points.`;

async function extractTextFromPdf(pdfArrayBuffer: ArrayBuffer): Promise<string> {
  console.log("Starting PDF extraction with pdfjs-serverless...");
  
  try {
    const data = new Uint8Array(pdfArrayBuffer);
    const doc = await getDocument({ data, useSystemFonts: true }).promise;
    
    console.log(`PDF loaded successfully. Total pages: ${doc.numPages}`);
    
    const textParts: string[] = [];
    const totalPages = Math.min(doc.numPages, 50); // Limit to 50 pages to prevent timeouts
    
    for (let i = 1; i <= totalPages; i++) {
      const page = await doc.getPage(i);
      const textContent = await page.getTextContent();
      
      // Extract text items and join with proper spacing
      const pageText = textContent.items
        .filter((item: any) => item.str && item.str.trim())
        .map((item: any) => item.str)
        .join(' ');
      
      if (pageText.trim()) {
        textParts.push(`[Page ${i}]\n${pageText}`);
      }
    }
    
    const result = textParts.join('\n\n');
    
    console.log(`Extracted ${result.length} characters from ${totalPages} pages`);
    
    // Validate extraction quality
    if (result.trim().length < 100) {
      throw new Error("PDF appears to be image-based or contains no extractable text");
    }
    
    return result;
  } catch (error) {
    console.error("PDF extraction error:", error);
    throw new Error(`Failed to extract PDF text: ${error instanceof Error ? error.message : String(error)}`);
  }
}

serve(async (req) => {
  if (req.method === "OPTIONS") {
    return new Response(null, { headers: corsHeaders });
  }

  try {
    const { materialId, fileUrl, forceRefresh } = await req.json();

    if (!materialId) {
      return new Response(
        JSON.stringify({ error: "materialId is required" }),
        { status: 400, headers: { ...corsHeaders, "Content-Type": "application/json" } }
      );
    }

    const OPENAI_API_KEY = Deno.env.get("OPENAI_API_KEY");
    if (!OPENAI_API_KEY) {
      throw new Error("OPENAI_API_KEY is not configured");
    }

    const supabaseUrl = Deno.env.get("SUPABASE_URL")!;
    const supabaseKey = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!;
    const supabase = createClient(supabaseUrl, supabaseKey);

    // Check if we already have extracted content (and it's not corrupted)
    if (!forceRefresh) {
      const { data: existingContent } = await supabase
        .from("document_content")
        .select("*")
        .eq("material_id", materialId)
        .maybeSingle();

      // Only use cache if it has valid content (not an extraction failure)
      if (existingContent && 
          existingContent.summary && 
          !existingContent.summary.startsWith("EXTRACTION_FAILED") &&
          !existingContent.summary.includes("can't analyze the actual") &&
          existingContent.extracted_text?.length > 100) {
        console.log("Returning cached content for material:", materialId);
        return new Response(
          JSON.stringify({ 
            summary: existingContent.summary,
            extractedText: existingContent.extracted_text,
            tokenCount: existingContent.token_count,
            cached: true
          }),
          { headers: { ...corsHeaders, "Content-Type": "application/json" } }
        );
      }
    }

    // Get file URL from storage if not provided
    let downloadUrl = fileUrl;
    if (!downloadUrl) {
      const { data: material } = await supabase
        .from("event_materials")
        .select("file_path")
        .eq("id", materialId)
        .single();

      if (!material) {
        return new Response(
          JSON.stringify({ error: "Material not found" }),
          { status: 404, headers: { ...corsHeaders, "Content-Type": "application/json" } }
        );
      }

      const { data: signedUrlData } = await supabase.storage
        .from("decks")
        .createSignedUrl(material.file_path, 3600);

      downloadUrl = signedUrlData?.signedUrl;
    }

    if (!downloadUrl) {
      return new Response(
        JSON.stringify({ error: "Could not get file URL" }),
        { status: 400, headers: { ...corsHeaders, "Content-Type": "application/json" } }
      );
    }

    // Download the file
    console.log("Downloading file from storage...");
    const fileResponse = await fetch(downloadUrl);
    if (!fileResponse.ok) {
      throw new Error(`Failed to download file: ${fileResponse.status}`);
    }

    const arrayBuffer = await fileResponse.arrayBuffer();
    const contentType = fileResponse.headers.get("content-type") || "";
    console.log(`File downloaded. Size: ${arrayBuffer.byteLength} bytes, Type: ${contentType}`);

    let extractedText = "";

    // Extract text based on file type
    if (contentType.includes("pdf")) {
      extractedText = await extractTextFromPdf(arrayBuffer);
    } else if (contentType.includes("text")) {
      const decoder = new TextDecoder();
      extractedText = decoder.decode(arrayBuffer);
    } else {
      // For other types, try to extract readable text
      const decoder = new TextDecoder("utf-8", { fatal: false });
      extractedText = decoder.decode(arrayBuffer);
    }

    // Validate extraction result
    if (!extractedText || extractedText.trim().length < 100) {
      console.error("Extraction failed: insufficient text content");
      
      // Store the failure so we don't retry repeatedly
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
          error: "Could not extract readable text from document. The PDF may be image-based or encrypted.",
          extractedText: "",
          summary: ""
        }),
        { status: 200, headers: { ...corsHeaders, "Content-Type": "application/json" } }
      );
    }

    // Truncate to ~20k tokens worth (roughly 80k chars) for summarization input
    const maxInputChars = 80000;
    const truncatedText = extractedText.slice(0, maxInputChars);
    console.log(`Sending ${truncatedText.length} characters to AI for summarization...`);

    // Generate summary using OpenAI GPT-5.2
    const aiResponse = await fetch("https://api.openai.com/v1/chat/completions", {
      method: "POST",
      headers: {
        Authorization: `Bearer ${OPENAI_API_KEY}`,
        "Content-Type": "application/json",
      },
      body: JSON.stringify({
        model: "gpt-5.2",
        messages: [
          { role: "system", content: SUMMARIZATION_PROMPT },
          { role: "user", content: `Analyze and summarize this document:\n\n${truncatedText}` },
        ],
        temperature: 0.1,
      }),
    });

    if (!aiResponse.ok) {
      if (aiResponse.status === 429) {
        return new Response(
          JSON.stringify({ error: "Rate limit exceeded. Please try again later." }),
          { status: 429, headers: { ...corsHeaders, "Content-Type": "application/json" } }
        );
      }
      if (aiResponse.status === 402) {
        return new Response(
          JSON.stringify({ error: "AI credits exhausted. Please add funds." }),
          { status: 402, headers: { ...corsHeaders, "Content-Type": "application/json" } }
        );
      }
      const errorText = await aiResponse.text();
      console.error("AI gateway error:", aiResponse.status, errorText);
      throw new Error(`AI gateway error: ${aiResponse.status}`);
    }

    const aiData = await aiResponse.json();
    const summary = aiData.choices?.[0]?.message?.content?.trim() || "";
    console.log(`Summary generated: ${summary.length} characters`);

    // Estimate token count (rough: 4 chars per token)
    const tokenCount = Math.ceil(summary.length / 4);

    // Delete existing content if refreshing
    if (forceRefresh) {
      await supabase
        .from("document_content")
        .delete()
        .eq("material_id", materialId);
    }

    // Store in database (upsert to handle re-extraction)
    const { error: upsertError } = await supabase
      .from("document_content")
      .upsert({
        material_id: materialId,
        extracted_text: extractedText.slice(0, 500000), // Limit stored raw text
        summary,
        token_count: tokenCount,
      }, {
        onConflict: 'material_id'
      });

    if (upsertError) {
      console.error("Failed to store document content:", upsertError);
    }

    return new Response(
      JSON.stringify({
        summary,
        tokenCount,
        extractedLength: extractedText.length,
        cached: false
      }),
      { headers: { ...corsHeaders, "Content-Type": "application/json" } }
    );

  } catch (error) {
    console.error("extract-document error:", error);
    return new Response(
      JSON.stringify({ error: error instanceof Error ? error.message : "Unknown error" }),
      { status: 500, headers: { ...corsHeaders, "Content-Type": "application/json" } }
    );
  }
});
