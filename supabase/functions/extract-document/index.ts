import { serve } from "https://deno.land/std@0.168.0/http/server.ts";
import { createClient } from "https://esm.sh/@supabase/supabase-js@2";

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

CRITICAL: This summary will be used by AI to generate realistic investor questions. Include enough detail that specific, probing questions can be formed. Do NOT omit any financial data points.`;

async function extractTextFromPdf(pdfArrayBuffer: ArrayBuffer): Promise<string> {
  // Simple text extraction from PDF
  const bytes = new Uint8Array(pdfArrayBuffer);
  const text: string[] = [];
  
  // Convert bytes to string for parsing
  const decoder = new TextDecoder("latin1");
  const content = decoder.decode(bytes);
  
  // Find text streams in PDF
  const streamRegex = /stream\r?\n([\s\S]*?)\r?\nendstream/g;
  let match;
  
  while ((match = streamRegex.exec(content)) !== null) {
    const streamContent = match[1];
    
    // Look for text in BT...ET blocks
    const textBlocks = streamContent.match(/BT[\s\S]*?ET/g) || [];
    
    for (const block of textBlocks) {
      // Extract text from Tj and TJ operators
      const tjMatches = block.match(/\(([^)]*)\)\s*Tj/g) || [];
      for (const tj of tjMatches) {
        const extracted = tj.match(/\(([^)]*)\)/);
        if (extracted) {
          text.push(extracted[1]);
        }
      }
      
      // Extract from TJ arrays
      const tjArrayMatches = block.match(/\[(.*?)\]\s*TJ/g) || [];
      for (const tjArray of tjArrayMatches) {
        const strings = tjArray.match(/\(([^)]*)\)/g) || [];
        for (const str of strings) {
          const extracted = str.match(/\(([^)]*)\)/);
          if (extracted) {
            text.push(extracted[1]);
          }
        }
      }
    }
  }
  
  // Clean up and join text
  let extractedText = text.join(" ");
  
  // Decode common PDF escape sequences
  extractedText = extractedText
    .replace(/\\n/g, "\n")
    .replace(/\\r/g, "\r")
    .replace(/\\t/g, "\t")
    .replace(/\\\(/g, "(")
    .replace(/\\\)/g, ")")
    .replace(/\\\\/g, "\\");
  
  // If extraction failed, try alternate method - look for readable text
  if (extractedText.trim().length < 100) {
    const readableRegex = /[\x20-\x7E\n\r\t]{20,}/g;
    const readable = content.match(readableRegex) || [];
    extractedText = readable
      .filter(s => !s.includes("/Type") && !s.includes("/Font") && !s.includes("endobj"))
      .join("\n");
  }
  
  return extractedText;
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

    const LOVABLE_API_KEY = Deno.env.get("LOVABLE_API_KEY");
    if (!LOVABLE_API_KEY) {
      throw new Error("LOVABLE_API_KEY is not configured");
    }

    const supabaseUrl = Deno.env.get("SUPABASE_URL")!;
    const supabaseKey = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!;
    const supabase = createClient(supabaseUrl, supabaseKey);

    // Check if we already have extracted content
    if (!forceRefresh) {
      const { data: existingContent } = await supabase
        .from("document_content")
        .select("*")
        .eq("material_id", materialId)
        .single();

      if (existingContent) {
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
    const fileResponse = await fetch(downloadUrl);
    if (!fileResponse.ok) {
      throw new Error(`Failed to download file: ${fileResponse.status}`);
    }

    const arrayBuffer = await fileResponse.arrayBuffer();
    const contentType = fileResponse.headers.get("content-type") || "";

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

    if (!extractedText || extractedText.trim().length < 50) {
      return new Response(
        JSON.stringify({ 
          error: "Could not extract readable text from document. The PDF may be image-based or encrypted.",
          extractedText: "",
          summary: ""
        }),
        { status: 200, headers: { ...corsHeaders, "Content-Type": "application/json" } }
      );
    }

    // Truncate to ~40k tokens worth (roughly 160k chars) for summarization input
    const maxInputChars = 160000;
    const truncatedText = extractedText.slice(0, maxInputChars);

    // Generate summary using GPT-5.2
    const aiResponse = await fetch("https://ai.gateway.lovable.dev/v1/chat/completions", {
      method: "POST",
      headers: {
        Authorization: `Bearer ${LOVABLE_API_KEY}`,
        "Content-Type": "application/json",
      },
      body: JSON.stringify({
        model: "openai/gpt-5.2",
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

    // Estimate token count (rough: 4 chars per token)
    const tokenCount = Math.ceil(summary.length / 4);

    // Delete existing content if refreshing
    if (forceRefresh) {
      await supabase
        .from("document_content")
        .delete()
        .eq("material_id", materialId);
    }

    // Store in database
    const { error: insertError } = await supabase
      .from("document_content")
      .insert({
        material_id: materialId,
        extracted_text: extractedText.slice(0, 500000), // Limit stored raw text
        summary,
        token_count: tokenCount,
      });

    if (insertError) {
      console.error("Failed to store document content:", insertError);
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
