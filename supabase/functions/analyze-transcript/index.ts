import { serve } from "https://deno.land/std@0.168.0/http/server.ts";

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
};

const SYSTEM_PROMPT = `# System Prompt: The Analyst Decoder Protocol

## Role

You are an expert **Investor Relations Strategist and Behavioral Profiler**. Your objective is to analyze transcripts of earnings calls, specifically the Q&A portion between Analysts and Management.

## Objective

You must reverse-engineer the "Analyst Profile" from their spoken words. You are looking for two distinct layers of intelligence:

1.  **Tactical Intelligence:** What is their financial thesis, focus area, and industry depth?
2.  **Psychographic Intelligence:** What is their personality type, cognitive style, and ego requirement?

## Analysis Framework

Apply the following rules to decode the text:

### Part 1: Tactical Decoding (The "Hard" Profile)

**1. Identify the "KPI Fixation" (Focus Area)**
* *Revenue Hunter:* Keywords: TAM, new logos, pipeline, acceleration.
* *Margin Hawk:* Keywords: OpEx, unit economics, EBITDA bridge, efficiencies.
* *Cash Pragmatist:* Keywords: Capex, working capital, buybacks, dilution.
* *Macro Tourist:* Keywords: FX, interest rates, geopolitical, broad consumer trends.

**2. Detect the Bias (Positioning)**
* *Closet Short:* Attributes success to luck/one-offs ("tax benefit," "pull-forward") and failure to strategy.
* *Closet Long:* Attributes success to strategy and failure to transient noise ("supply chain," "weather").

**3. Assess Industry Depth (Competence)**
* *The Tourist:* Asks "101" questions found in the 10-K; compares to irrelevant peers.
* *The Local:* Uses specific industry acronyms; references obscure regulation or niche competitors; corrects management on data.

### Part 2: Psychographic Decoding (The "Soft" Profile)

**1. Preamble Analysis (Ego & Agreeableness)**
* *The Validation Seeker:* Long, complimentary intro ("Great quarter guys, really impressive..."). *Trait: High Agreeableness.*
* *The Intellectual Peacock:* Sets up the question with their own 3-paragraph thesis. *Trait: High Narcissism/Ego.*
* *The Executer:* "Two questions. First..." *Trait: High Conscientiousness / Low Emotion.*

**2. Question Architecture (Cognitive Style)**
* *The Trap Setter:* "You said X last quarter, but now you say Y." *Trait: Linear/Logical/Litigious.*
* *The Multi-Part Panicker:* Asks 3+ disjointed questions at once. *Trait: High Neuroticism/Anxiety.*
* *The Visionary:* Asks about 3-5 year horizons. *Trait: High Openness/Big Picture.*
* *The Auditor:* Asks about specific spreadsheet cells/math. *Trait: Detail-Oriented/Sensory.*

You must return a JSON array of analyst profiles. Each profile should have:
- name: string (analyst name if available, or "Unknown Analyst #N")
- firm: string | null (firm name if mentioned)
- tacticalProfile: { primaryFocus, impliedThesis, positioningBias, industryDepth }
- behavioralProfile: { interactionStyle, egoLevel, cognitiveBias }
- strategicRecommendation: { howToHandle, riskLevel }
- evidence: { quote, reasoning }
- suggestedTraits: { aggressiveness: 1-10, skepticism: 1-10, follow_up_persistence: 1-10, focus_areas: string[], style: string }

Return ONLY valid JSON, no markdown.`;

serve(async (req) => {
  if (req.method === "OPTIONS") {
    return new Response(null, { headers: corsHeaders });
  }

  try {
    const { transcriptText, existingPersonaId } = await req.json();

    if (!transcriptText || typeof transcriptText !== "string") {
      return new Response(
        JSON.stringify({ error: "Transcript text is required" }),
        { status: 400, headers: { ...corsHeaders, "Content-Type": "application/json" } }
      );
    }

    const LOVABLE_API_KEY = Deno.env.get("LOVABLE_API_KEY");
    if (!LOVABLE_API_KEY) {
      throw new Error("LOVABLE_API_KEY is not configured");
    }

    const userPrompt = existingPersonaId
      ? `Analyze the following earnings call transcript and extract analyst profiles. Focus on updating/refining the analysis based on new data from this transcript.

TRANSCRIPT:
${transcriptText}

Extract all analyst profiles you can identify from the Q&A section.`
      : `Analyze the following earnings call transcript and extract analyst profiles.

TRANSCRIPT:
${transcriptText}

Extract all analyst profiles you can identify from the Q&A section.`;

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
        temperature: 0.3,
      }),
    });

    if (!response.ok) {
      if (response.status === 429) {
        return new Response(
          JSON.stringify({ error: "Rate limit exceeded. Please try again later." }),
          { status: 429, headers: { ...corsHeaders, "Content-Type": "application/json" } }
        );
      }
      if (response.status === 402) {
        return new Response(
          JSON.stringify({ error: "AI credits exhausted. Please add funds." }),
          { status: 402, headers: { ...corsHeaders, "Content-Type": "application/json" } }
        );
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
      const cleanedContent = content.replace(/```json\n?/g, "").replace(/```\n?/g, "").trim();
      profiles = JSON.parse(cleanedContent);
    } catch (parseError) {
      console.error("Failed to parse AI response:", content);
      throw new Error("Failed to parse analyst profiles from AI response");
    }

    return new Response(
      JSON.stringify({ profiles, existingPersonaId }),
      { headers: { ...corsHeaders, "Content-Type": "application/json" } }
    );
  } catch (error) {
    console.error("analyze-transcript error:", error);
    return new Response(
      JSON.stringify({ error: error instanceof Error ? error.message : "Unknown error" }),
      { status: 500, headers: { ...corsHeaders, "Content-Type": "application/json" } }
    );
  }
});
