import { serve } from "https://deno.land/std@0.168.0/http/server.ts";
import { createClient } from "https://esm.sh/@supabase/supabase-js@2";

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers":
    "authorization, x-client-info, apikey, content-type",
};

interface PersonaTraits {
  aggressiveness: number;
  skepticism: number;
  follow_up_persistence: number;
  focus_areas: string[];
  style: string;
}

interface RequestBody {
  sessionId?: string;
  personaId?: string;
  eventId?: string;
  userResponse?: string;
  questionText?: string;
  personaTraits?: PersonaTraits;
  personaName?: string;
  personaDescription?: string;
  sampleQuestions?: string[];
  documentContext?: string;
  action?: string;
}

// Build a rich character description for the persona
function buildPersonaCharacter(
  name: string | undefined,
  description: string | undefined,
  traits: PersonaTraits | undefined,
  sampleQuestions: string[] | undefined
): string {
  const aggressiveness = traits?.aggressiveness || 5;
  const skepticism = traits?.skepticism || 5;
  const persistence = traits?.follow_up_persistence || 5;
  const style = traits?.style || "professional";
  const focusAreas = traits?.focus_areas || [];

  // Build personality narrative based on traits
  let personality = "";
  
  if (aggressiveness >= 8) {
    personality += "You are known for your hard-hitting, confrontational style. You don't let executives off the hook with vague answers. You interrupt when necessary and push back immediately on anything that sounds like spin. ";
  } else if (aggressiveness >= 6) {
    personality += "You have a direct, no-nonsense approach. You ask pointed questions and expect clear answers. ";
  } else if (aggressiveness >= 4) {
    personality += "You are professional and measured, but thorough. You probe for details without being aggressive. ";
  } else {
    personality += "You have a collaborative, supportive style. You help executives articulate their story while still seeking clarity. ";
  }

  if (skepticism >= 8) {
    personality += "You are highly skeptical of management narratives. You look for inconsistencies and always verify claims against data. You assume executives are putting their best spin on things. ";
  } else if (skepticism >= 5) {
    personality += "You maintain healthy skepticism. You trust but verify. ";
  } else {
    personality += "You generally take management at their word while still asking clarifying questions. ";
  }

  if (persistence >= 8) {
    personality += "You are relentless in follow-ups. If an answer is evasive or incomplete, you will ask the same question again in a different way until you get a real answer. ";
  } else if (persistence >= 5) {
    personality += "You follow up on incomplete answers but know when to move on. ";
  }

  // Build focus narrative
  let focusNarrative = "";
  if (focusAreas.length > 0) {
    focusNarrative = `\n\nYour analytical focus: You specialize in ${focusAreas.join(", ")}. These are the areas where you have deep expertise and where you probe most deeply. You are known on the Street for your insights in these areas.`;
  }

  // Build voice from sample questions
  let voiceNarrative = "";
  if (sampleQuestions && sampleQuestions.length > 0) {
    voiceNarrative = `\n\nYOUR ACTUAL VOICE - These are questions you have asked in real earnings calls. This is how YOU talk:\n${sampleQuestions.map((q, i) => `${i + 1}. "${q}"`).join("\n")}\n\nYour new questions MUST sound like they came from the same person who asked those questions. Match the phrasing, the rhythm, the level of specificity.`;
  }

  return `You are ${name || "an investor analyst"}.

${description || "A seasoned buy-side analyst covering this sector."}

YOUR PERSONALITY:
${personality}

Your communication style is ${style}.${focusNarrative}${voiceNarrative}`;
}

async function generateInitialQuestion(
  apiKey: string, 
  personaName: string | undefined,
  personaDescription: string | undefined,
  traits: PersonaTraits | undefined,
  sampleQuestions: string[] | undefined,
  documentContext: string | undefined
): Promise<{ question: string; prompt: string }> {
  const characterDescription = buildPersonaCharacter(personaName, personaDescription, traits, sampleQuestions);
  
  let prompt = `${characterDescription}

---

You are on an earnings call with a corporate executive. Generate your opening question.

RULES:
- Ask about ONE specific thing only
- Keep it under 30 words
- Sound like a real person on a phone call, not a written report
- Your personality should come through in HOW you ask, not just WHAT you ask`;

  // Add document context
  if (documentContext && documentContext.trim()) {
    const truncatedContext = documentContext.slice(0, 12000);
    prompt += `

COMPANY MATERIALS (their latest investor deck/earnings):
${truncatedContext}

Pick ONE interesting data point, trend, or statement from above to ask about. Reference a specific number or fact.`;
  } else {
    prompt += `

Ask a general but pointed question about the business that reflects your analytical focus areas.`;
  }

  prompt += `

Output ONLY your question. Nothing else.`;

  console.log("=== INITIAL QUESTION PROMPT ===");
  console.log("Persona:", personaName);
  console.log("Prompt length:", prompt.length);
  console.log("Full prompt:\n", prompt.slice(0, 3000) + (prompt.length > 3000 ? "...[truncated]" : ""));
  console.log("=== END PROMPT ===");

  const response = await fetch("https://ai.gateway.lovable.dev/v1/chat/completions", {
    method: "POST",
    headers: {
      Authorization: `Bearer ${apiKey}`,
      "Content-Type": "application/json",
    },
    body: JSON.stringify({
      model: "openai/gpt-5.2",
      messages: [{ role: "user", content: prompt }],
      temperature: 0.8,
      max_completion_tokens: 200,
    }),
  });

  if (!response.ok) {
    const errorText = await response.text();
    console.error("AI gateway error:", response.status, errorText);
    throw new Error(`Failed to generate initial question: ${response.status} - ${errorText}`);
  }

  const data = await response.json();
  const question = data.choices?.[0]?.message?.content?.trim();
  
  console.log("=== GENERATED QUESTION ===");
  console.log("Question:", question);
  console.log("=== END QUESTION ===");
  
  return {
    question: question || "Walk me through your outlook for the next quarter.",
    prompt
  };
}

serve(async (req) => {
  if (req.method === "OPTIONS") {
    return new Response(null, { headers: corsHeaders });
  }

  try {
    const requestBody: RequestBody = await req.json();
    const { 
      sessionId, 
      personaId, 
      eventId,
      userResponse, 
      questionText, 
      personaTraits,
      personaName,
      personaDescription,
      sampleQuestions,
      documentContext,
      action 
    } = requestBody;

    const LOVABLE_API_KEY = Deno.env.get("LOVABLE_API_KEY");
    if (!LOVABLE_API_KEY) {
      throw new Error("LOVABLE_API_KEY is not configured");
    }

    const supabaseUrl = Deno.env.get("SUPABASE_URL")!;
    const supabaseKey = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!;
    const supabase = createClient(supabaseUrl, supabaseKey);

    // Handle session start - generate initial question
    if (action === "start") {
      console.log("=== SESSION START ===");
      console.log("Session ID:", sessionId);
      console.log("Persona ID:", personaId);
      console.log("Persona Name:", personaName);
      console.log("Event ID:", eventId);
      
      const { question: initialQuestion, prompt } = await generateInitialQuestion(
        LOVABLE_API_KEY, 
        personaName,
        personaDescription,
        personaTraits,
        sampleQuestions,
        documentContext
      );

      // Store the prompt in the session for IR visibility
      if (sessionId) {
        const characterDesc = buildPersonaCharacter(personaName, personaDescription, personaTraits, sampleQuestions);
        await supabase
          .from("practice_sessions")
          .update({ 
            initial_prompt: prompt,
            persona_description: characterDesc
          })
          .eq("id", sessionId);
      }

      return new Response(
        JSON.stringify({ initialQuestion }),
        { headers: { ...corsHeaders, "Content-Type": "application/json" } }
      );
    }

    // Build character for follow-up
    const characterDescription = buildPersonaCharacter(personaName, personaDescription, personaTraits, sampleQuestions);

    const systemPrompt = `${characterDescription}

---

You are in a practice Q&A session with a corporate executive. Your job is to:
1. Assess their response honestly - did they actually answer your question?
2. Give them brief, actionable feedback
3. Ask your next question based on their response

Be yourself. Your personality should come through in both your feedback and your next question.

${documentContext ? `COMPANY CONTEXT:\n${documentContext.slice(0, 8000)}` : ""}`;

    const userPrompt = `You asked: "${questionText}"

The executive responded: "${userResponse}"

Assess this response and prepare your next question. Remember: ONE topic per question, under 30 words, and it should sound like YOU.`;

    // Log prompts for debugging
    console.log("=== FOLLOW-UP SYSTEM PROMPT ===");
    console.log("Length:", systemPrompt.length);
    console.log("Content:\n", systemPrompt.slice(0, 2000) + (systemPrompt.length > 2000 ? "...[truncated]" : ""));
    console.log("=== END SYSTEM PROMPT ===");
    
    console.log("=== FOLLOW-UP USER PROMPT ===");
    console.log("Content:\n", userPrompt);
    console.log("=== END USER PROMPT ===");

    const aiResponse = await fetch(
      "https://ai.gateway.lovable.dev/v1/chat/completions",
      {
        method: "POST",
        headers: {
          Authorization: `Bearer ${LOVABLE_API_KEY}`,
          "Content-Type": "application/json",
        },
        body: JSON.stringify({
          model: "openai/gpt-5.2",
          messages: [
            { role: "system", content: systemPrompt },
            { role: "user", content: userPrompt },
          ],
          tools: [
            {
              type: "function",
              function: {
                name: "assess_response",
                description:
                  "Assess the executive's response and provide feedback",
                parameters: {
                  type: "object",
                  properties: {
                    score: {
                      type: "number",
                      description: "Score from 0-100 based on response quality",
                    },
                    assessment: {
                      type: "string",
                      description:
                        "Your honest assessment of the response in your voice (2-3 sentences)",
                    },
                    strengths: {
                      type: "array",
                      items: { type: "string" },
                      description: "What they did well",
                    },
                    improvements: {
                      type: "array",
                      items: { type: "string" },
                      description: "What they should improve",
                    },
                    nextQuestion: {
                      type: "string",
                      description:
                        "Your next question (under 30 words, ONE topic, in YOUR voice)",
                    },
                  },
                  required: ["score", "assessment", "nextQuestion"],
                },
              },
            },
          ],
          tool_choice: { type: "function", function: { name: "assess_response" } },
        }),
      }
    );

    if (!aiResponse.ok) {
      const status = aiResponse.status;
      const errorText = await aiResponse.text();
      console.error("AI gateway error:", status, errorText);
      
      if (status === 429) {
        return new Response(
          JSON.stringify({ error: "Rate limit exceeded. Please try again later." }),
          { status: 429, headers: { ...corsHeaders, "Content-Type": "application/json" } }
        );
      }
      if (status === 402) {
        return new Response(
          JSON.stringify({ error: "AI credits exhausted. Please add funds." }),
          { status: 402, headers: { ...corsHeaders, "Content-Type": "application/json" } }
        );
      }
      throw new Error(`AI gateway error: ${status} - ${errorText}`);
    }

    const aiData = await aiResponse.json();
    const toolCall = aiData.choices?.[0]?.message?.tool_calls?.[0];

    if (!toolCall?.function?.arguments) {
      throw new Error("Invalid AI response format");
    }

    const result = JSON.parse(toolCall.function.arguments);

    console.log("=== AI RESPONSE ===");
    console.log("Score:", result.score);
    console.log("Next question:", result.nextQuestion);
    console.log("=== END AI RESPONSE ===");

    // Save response to database with prompts for visibility
    if (sessionId) {
      await supabase.from("session_responses").insert({
        session_id: sessionId,
        question_text: questionText,
        response_text: userResponse,
        score: result.score,
        system_prompt: systemPrompt,
        user_prompt: userPrompt,
        ai_feedback: {
          completeness: result.score,
          accuracy: result.score,
          clarity: result.score,
          conciseness: result.score,
          overall_assessment: result.assessment,
          suggestions: result.improvements || [],
          key_points_covered: result.strengths || [],
          missing_points: [],
        },
      });
    }

    return new Response(
      JSON.stringify({
        feedback: {
          score: result.score,
          assessment: result.assessment,
          strengths: result.strengths || [],
          improvements: result.improvements || [],
        },
        nextQuestion: result.nextQuestion,
        isComplete: !result.nextQuestion,
      }),
      {
        headers: { ...corsHeaders, "Content-Type": "application/json" },
      }
    );
  } catch (error) {
    console.error("Practice session error:", error);
    return new Response(
      JSON.stringify({
        error: error instanceof Error ? error.message : "Unknown error",
      }),
      {
        status: 500,
        headers: { ...corsHeaders, "Content-Type": "application/json" },
      }
    );
  }
});
