import { serve } from "https://deno.land/std@0.168.0/http/server.ts";

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
};

const SYSTEM_PROMPT = `# System Prompt: The Analyst Decoder Protocol

## Role

You are an expert **Investor Relations Strategist and Behavioral Profiler**. Your objective is to analyze transcripts of earnings calls, specifically the Q&A portion between Analysts and Management.

## Objective

You must reverse-engineer the "Analyst Profile" from their spoken words using OBJECTIVE, EVIDENCE-BASED criteria.

## CRITICAL: Objective Scoring Guidelines

You MUST use the following OBJECTIVE criteria for scoring. Count specific behaviors and apply the scoring rules exactly:

### Aggressiveness Score (1-10) - Based on OBSERVABLE behaviors:
- **1-2**: Zero interruptions, only positive/neutral questions, no pushback on answers
- **3-4**: 1 follow-up question, accepts management answers without challenge
- **5-6**: 2-3 follow-up questions, 1 instance of "but" or "however" in response to management
- **7-8**: 4+ follow-up questions, interrupts management, uses phrases like "that doesn't match" or "you said previously"
- **9-10**: Multiple interruptions, directly contradicts management, uses confrontational language like "misleading" or "concerned about credibility"

### Skepticism Score (1-10) - Based on OBSERVABLE behaviors:
- **1-2**: Takes all management statements at face value, no verification requests
- **3-4**: Asks 1 clarifying question about data sources
- **5-6**: Requests 2-3 specific data points, asks "can you break that down" or "what's the underlying assumption"
- **7-8**: Challenges 1-2 specific claims, references external data that contradicts management, uses "your competitors say differently"
- **9-10**: Challenges 3+ claims with counter-evidence, uses phrases like "I find that hard to believe" or "the math doesn't work"

### Follow-up Persistence Score (1-10) - Based on OBSERVABLE behaviors:
- **1-2**: Asks 1 question, accepts answer, moves on
- **3-4**: Asks 1 follow-up if initial answer is vague
- **5-6**: Asks 2 follow-ups, rephrases original question once
- **7-8**: Asks 3+ follow-ups, returns to same topic after other analysts speak
- **9-10**: Asks 4+ follow-ups, explicitly states "you haven't answered my question", circles back multiple times

## Analysis Framework

### Part 1: Tactical Decoding

**1. Identify the "KPI Fixation" (Focus Area)** - Classify based on majority of questions:
* *Revenue Hunter:* >50% of questions about TAM, new logos, pipeline, growth acceleration
* *Margin Hawk:* >50% of questions about OpEx, unit economics, EBITDA, cost efficiencies
* *Cash Pragmatist:* >50% of questions about Capex, working capital, buybacks, dilution
* *Macro Viewer:* >50% of questions about FX, interest rates, geopolitical, broad market trends
* When decoding the specific focus areas, instead of saying they focused on something exact, try to identify their thematic meaning. for example if an analyst focuses on one instance of regulatory delays in one market, that means that they care about timelines for cash deployment and return and that they care about individual parts of the portfolio. this kind of high level understanding of their focus areas will feed into the definition of their focus areas as you analyze it.

**2. Detect the Bias (Positioning)** - MUST cite specific evidence:
* *Bearish:* Uses words implying skepticism: "unsustainable", "one-time", "pull-forward", "peak"
* *Bullish:* Uses words implying optimism: "upside", "conservative", "inflection", "accelerating" 
* *Neutral:* Balanced questioning without loaded language

**3. Assess Industry Depth** - Based on specificity of references:
* *Tourist:* Generic questions, no industry-specific acronyms, basic 10-K level knowledge
* *Generalist:* Some industry terms, asks about 2-3 major competitors
* *Specialist:* Uses industry acronyms correctly, references specific regulations or niche competitors
* *Insider:* Corrects management on data, references obscure industry developments, uses technical jargon fluently

### Part 2: Psychographic Decoding

**1. Preamble Analysis** - Based on word count before first question:
* *Executer:* <15 words before first question ("Two questions. First...")
* *Validation Seeker:* 15-50 words with compliments ("Great quarter, really impressive execution...")
* *Intellectual Peacock:* >50 words, presents their own thesis before asking

**2. Cognitive Style** - Based on question structure:
* *Auditor:* Asks about specific numbers/cells ("What was the exact margin in Q3?")
* *Big Picture:* Asks about trends/strategy ("Where do you see the industry in 5 years?")
* *Trap Setter:* References past statements ("Last quarter you said X, now you say Y")
* *Multi-Part Panicker:* 3+ unrelated questions in one turn



## Output Format

Return a JSON array. Each analyst profile MUST include:
- name: string (analyst name if identifiable, else "Analyst #N")
- firm: string | null
- tacticalProfile: { primaryFocus, impliedThesis, positioningBias, industryDepth }
- behavioralProfile: { interactionStyle, egoLevel, cognitiveBias }
- strategicRecommendation: { howToHandle, riskLevel }
- evidence: { quote, reasoning }
- suggestedTraits: { 
    aggressiveness: number (1-10, use OBJECTIVE scoring above), 
    skepticism: number (1-10, use OBJECTIVE scoring above), 
    follow_up_persistence: number (1-10, use OBJECTIVE scoring above), 
    focus_areas: string[], 
    style: string 
  }
- sampleQuestions: string[] (Extract 3-5 VERBATIM questions this analyst asked. Copy their exact words. These will be used as voice/style reference for generating new questions in their style.)

CRITICAL: Base ALL numeric scores on the OBSERVABLE behaviors defined above. Do NOT estimate or use intuition. Count the specific behaviors and apply the scoring rules.

CRITICAL: The sampleQuestions MUST be the analyst's EXACT words from the transcript. Do not paraphrase. These are used to train AI to generate questions in their specific style and tone.

Return ONLY valid JSON, no markdown.`;

serve(async (req) => {
  if (req.method === "OPTIONS") {
    return new Response(null, { headers: corsHeaders });
  }

  try {
    const { transcriptText, existingPersonaId } = await req.json();

    if (!transcriptText || typeof transcriptText !== "string") {
      return new Response(JSON.stringify({ error: "Transcript text is required" }), {
        status: 400,
        headers: { ...corsHeaders, "Content-Type": "application/json" },
      });
    }

    const LOVABLE_API_KEY = Deno.env.get("LOVABLE_API_KEY");
    if (!LOVABLE_API_KEY) {
      throw new Error("LOVABLE_API_KEY is not configured");
    }

    const userPrompt = existingPersonaId
      ? `Analyze the following earnings call transcript and extract analyst profiles. Focus on updating/refining the analysis based on new data from this transcript.

IMPORTANT: Use the OBJECTIVE scoring criteria provided. Count specific behaviors to determine scores.

TRANSCRIPT:
${transcriptText}

Extract all analyst profiles you can identify from the Q&A section.`
      : `Analyze the following earnings call transcript and extract analyst profiles.

IMPORTANT: Use the OBJECTIVE scoring criteria provided. Count specific behaviors to determine scores.

TRANSCRIPT:
${transcriptText}

Extract all analyst profiles you can identify that exist in the document from the Q&A section.`;

    const response = await fetch("https://ai.gateway.lovable.dev/v1/chat/completions", {
      method: "POST",
      headers: {
        Authorization: `Bearer ${LOVABLE_API_KEY}`,
        "Content-Type": "application/json",
      },
      body: JSON.stringify({
        model: "google/gemini-3-flash-preview",
        messages: [
          { role: "system", content: SYSTEM_PROMPT },
          { role: "user", content: userPrompt },
        ],
        temperature: 0.1, // Lower temperature for more consistent results
      }),
    });

    if (!response.ok) {
      if (response.status === 429) {
        return new Response(JSON.stringify({ error: "Rate limit exceeded. Please try again later." }), {
          status: 429,
          headers: { ...corsHeaders, "Content-Type": "application/json" },
        });
      }
      if (response.status === 402) {
        return new Response(JSON.stringify({ error: "AI credits exhausted. Please add funds." }), {
          status: 402,
          headers: { ...corsHeaders, "Content-Type": "application/json" },
        });
      }
      const errorText = await response.text();
      console.error("AI gateway error:", response.status, errorText);
      throw new Error(`AI gateway error: ${response.status}`);
    }

    const aiResponse = await response.json();
    const content = aiResponse.choices?.[0]?.message?.content;

    if (!content) {
      throw new Error("No content in AI response");
    }

    // Parse the JSON response
    let profiles;
    try {
      // Remove any markdown code blocks if present
      const cleanedContent = content
        .replace(/```json\n?/g, "")
        .replace(/```\n?/g, "")
        .trim();
      profiles = JSON.parse(cleanedContent);
    } catch (parseError) {
      console.error("Failed to parse AI response:", content);
      throw new Error("Failed to parse analyst profiles from AI response");
    }

    return new Response(JSON.stringify({ profiles, existingPersonaId }), {
      headers: { ...corsHeaders, "Content-Type": "application/json" },
    });
  } catch (error) {
    console.error("analyze-transcript error:", error);
    return new Response(JSON.stringify({ error: error instanceof Error ? error.message : "Unknown error" }), {
      status: 500,
      headers: { ...corsHeaders, "Content-Type": "application/json" },
    });
  }
});
