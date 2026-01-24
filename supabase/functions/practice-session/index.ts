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

async function generateInitialQuestion(apiKey: string, traits?: PersonaTraits): Promise<string> {
  const style = traits?.style || "professional";
  const aggressiveness = traits?.aggressiveness || 5;
  const focusAreas = traits?.focus_areas?.length ? traits.focus_areas.join(", ") : "general business performance";
  
  const prompt = `You are an investor analyst with a ${style} communication style and aggressiveness level of ${aggressiveness}/10.
Generate a single opening question for a corporate executive practice Q&A session.
Focus areas: ${focusAreas}

The question should be:
- Relevant to investor relations and earnings discussions
- Appropriately challenging based on your aggressiveness level
- Clear and specific
- Something an actual analyst would ask

Return ONLY the question text, nothing else.`;

  const response = await fetch("https://ai.gateway.lovable.dev/v1/chat/completions", {
    method: "POST",
    headers: {
      Authorization: `Bearer ${apiKey}`,
      "Content-Type": "application/json",
    },
    body: JSON.stringify({
      model: "google/gemini-3-flash-preview",
      messages: [{ role: "user", content: prompt }],
    }),
  });

  if (!response.ok) {
    throw new Error(`Failed to generate initial question: ${response.status}`);
  }

  const data = await response.json();
  const question = data.choices?.[0]?.message?.content?.trim();
  
  return question || "What are your key priorities for driving shareholder value over the next 12 months?";
}

serve(async (req) => {
  if (req.method === "OPTIONS") {
    return new Response(null, { headers: corsHeaders });
  }

  try {
    const { sessionId, personaId, userResponse, questionText, personaTraits, action } =
      await req.json();

    const LOVABLE_API_KEY = Deno.env.get("LOVABLE_API_KEY");
    if (!LOVABLE_API_KEY) {
      throw new Error("LOVABLE_API_KEY is not configured");
    }

    const supabaseUrl = Deno.env.get("SUPABASE_URL")!;
    const supabaseKey = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!;
    const supabase = createClient(supabaseUrl, supabaseKey);

    // Handle session start - generate initial question
    if (action === "start") {
      const initialQuestion = await generateInitialQuestion(LOVABLE_API_KEY, personaTraits);
      return new Response(
        JSON.stringify({ initialQuestion }),
        { headers: { ...corsHeaders, "Content-Type": "application/json" } }
      );
    }

    // Get more questions for follow-up
    const { data: questions } = await supabase
      .from("questions")
      .select("question_text")
      .limit(10);

    const systemPrompt = buildSystemPrompt(personaTraits);
    const userPrompt = buildUserPrompt(
      questionText,
      userResponse,
      questions?.map((q) => q.question_text) || []
    );

    // Call Lovable AI Gateway
    const aiResponse = await fetch(
      "https://ai.gateway.lovable.dev/v1/chat/completions",
      {
        method: "POST",
        headers: {
          Authorization: `Bearer ${LOVABLE_API_KEY}`,
          "Content-Type": "application/json",
        },
        body: JSON.stringify({
          model: "google/gemini-3-flash-preview",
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
                        "Brief assessment of the response (2-3 sentences)",
                    },
                    strengths: {
                      type: "array",
                      items: { type: "string" },
                      description: "Key strengths of the response",
                    },
                    improvements: {
                      type: "array",
                      items: { type: "string" },
                      description: "Areas for improvement",
                    },
                    nextQuestion: {
                      type: "string",
                      description:
                        "The next question to ask (or null if session should end)",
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
      throw new Error(`AI gateway error: ${status}`);
    }

    const aiData = await aiResponse.json();
    const toolCall = aiData.choices?.[0]?.message?.tool_calls?.[0];

    if (!toolCall?.function?.arguments) {
      throw new Error("Invalid AI response format");
    }

    const result = JSON.parse(toolCall.function.arguments);

    // Save response to database
    if (sessionId) {
      await supabase.from("session_responses").insert({
        session_id: sessionId,
        question_text: questionText,
        response_text: userResponse,
        score: result.score,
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

function buildSystemPrompt(traits?: PersonaTraits): string {
  const style = traits?.style || "professional";
  const aggressiveness = traits?.aggressiveness || 5;
  const skepticism = traits?.skepticism || 5;

  return `You are an AI investor persona conducting a practice Q&A session with a corporate executive preparing for investor communications.

Your persona traits:
- Communication style: ${style}
- Aggressiveness level: ${aggressiveness}/10 (${aggressiveness > 7 ? "highly challenging and direct" : aggressiveness > 4 ? "balanced and probing" : "polite and supportive"})
- Skepticism level: ${skepticism}/10 (${skepticism > 7 ? "very skeptical, requires strong evidence" : skepticism > 4 ? "appropriately questioning" : "generally accepting"})
${traits?.focus_areas?.length ? `- Focus areas: ${traits.focus_areas.join(", ")}` : ""}

Your role is to:
1. Assess the executive's response to investor questions
2. Provide constructive feedback on clarity, completeness, and messaging
3. Ask relevant follow-up questions that investors would ask
4. Help the executive improve their communication skills

Be direct but constructive in your feedback. Focus on how responses would be perceived by actual investors and analysts.`;
}

function buildUserPrompt(
  question: string,
  response: string,
  availableQuestions: string[]
): string {
  return `The executive was asked: "${question}"

Their response was:
"${response}"

Please assess this response and:
1. Score it from 0-100 based on clarity, completeness, accuracy, and investor-readiness
2. Provide a brief 2-3 sentence assessment
3. List key strengths (if any)
4. Suggest improvements (if any)
5. Choose the next most relevant question from this list, or create a follow-up based on their response:
${availableQuestions.map((q, i) => `${i + 1}. ${q}`).join("\n")}

If the session should end (after sufficient practice), set nextQuestion to null.`;
}
