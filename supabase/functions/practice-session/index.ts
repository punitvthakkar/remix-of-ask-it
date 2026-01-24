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
  sampleQuestions?: string[];
  documentContext?: string;
  action?: string;
}

// Question style guidelines to prevent robotic compound questions
const QUESTION_STYLE_RULES = `
QUESTION STYLE RULES (CRITICAL - FOLLOW EXACTLY):
1. ONE TOPIC ONLY - Ask about ONE metric, ONE concern, or ONE strategic point
2. MAXIMUM 25 WORDS - Keep it punchy like a real analyst on a call
3. CONVERSATIONAL TONE - Sound like a human on a phone call, not a report
4. NO COMPOUND QUESTIONS - Never use "and" to chain multiple questions
5. NO DATA DUMPS - Pick ONE number to reference, not multiple metrics

GOOD EXAMPLES:
- "Your gross margin dropped 200 basis points. What's driving that?"
- "Can you unpack the 15% decline in North America?"
- "Walk me through the path to your 2025 margin targets."

BAD EXAMPLES (NEVER DO THIS):
- "With revenue up 5% but margins down 200bps and customer count declining 10% while ARPU increased 8%, can you walk us through..."
- "Given the macro headwinds affecting your TAM penetration and the competitive dynamics in EMEA alongside your stated goal of..."
`;

async function generateInitialQuestion(
  apiKey: string, 
  traits?: PersonaTraits,
  sampleQuestions?: string[],
  documentContext?: string
): Promise<string> {
  const style = traits?.style || "professional";
  const aggressiveness = traits?.aggressiveness || 5;
  const focusAreas = traits?.focus_areas?.length ? traits.focus_areas.join(", ") : "general business performance";
  
  let prompt = `You are an investor analyst with a ${style} communication style and aggressiveness level of ${aggressiveness}/10.
Generate a single opening question for a corporate executive practice Q&A session.
Focus areas: ${focusAreas}

${QUESTION_STYLE_RULES}`;

  // Add sample questions for voice reference
  if (sampleQuestions && sampleQuestions.length > 0) {
    prompt += `\n\nREFERENCE - Here are actual questions you have asked in the past. Mimic this style EXACTLY:
${sampleQuestions.map((q, i) => `${i + 1}. "${q}"`).join("\n")}

Your question should sound like it came from the same person who asked those questions.`;
  }

  // Add document context
  if (documentContext && documentContext.trim()) {
    // Truncate to prevent overwhelming the prompt
    const truncatedContext = documentContext.slice(0, 8000);
    prompt += `\n\nCOMPANY CONTEXT (key data points from their investor materials):
${truncatedContext}

Pick ONE specific number or fact from above to ask about. Do not reference multiple metrics.`;
  } else {
    prompt += `\n\nGenerate a realistic investor question that an analyst would ask during an earnings call.`;
  }

  prompt += `\n\nReturn ONLY the question text (under 25 words), nothing else.`;

  // Log the full prompt for debugging
  console.log("=== INITIAL QUESTION PROMPT ===");
  console.log("Persona traits:", JSON.stringify(traits));
  console.log("Sample questions count:", sampleQuestions?.length || 0);
  console.log("Document context length:", documentContext?.length || 0);
  console.log("Full prompt length:", prompt.length);
  console.log("Full prompt:\n", prompt.slice(0, 2000) + (prompt.length > 2000 ? "...[truncated]" : ""));
  console.log("=== END PROMPT ===");

  const response = await fetch("https://api.openai.com/v1/chat/completions", {
    method: "POST",
    headers: {
      Authorization: `Bearer ${apiKey}`,
      "Content-Type": "application/json",
    },
    body: JSON.stringify({
      model: "gpt-5.2",
      messages: [{ role: "user", content: prompt }],
      temperature: 0.7,
      max_tokens: 150, // Enforce brevity
    }),
  });

  if (!response.ok) {
    throw new Error(`Failed to generate initial question: ${response.status}`);
  }

  const data = await response.json();
  const question = data.choices?.[0]?.message?.content?.trim();
  
  console.log("=== GENERATED QUESTION ===");
  console.log("Question:", question);
  console.log("Word count:", question?.split(/\s+/).length || 0);
  console.log("=== END QUESTION ===");
  
  return question || "What are your key priorities for driving shareholder value over the next 12 months?";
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
      sampleQuestions,
      documentContext,
      action 
    } = requestBody;

    const OPENAI_API_KEY = Deno.env.get("OPENAI_API_KEY");
    if (!OPENAI_API_KEY) {
      throw new Error("OPENAI_API_KEY is not configured");
    }

    const supabaseUrl = Deno.env.get("SUPABASE_URL")!;
    const supabaseKey = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!;
    const supabase = createClient(supabaseUrl, supabaseKey);

    // Handle session start - generate initial question
    if (action === "start") {
      console.log("=== SESSION START ===");
      console.log("Session ID:", sessionId);
      console.log("Persona ID:", personaId);
      console.log("Event ID:", eventId);
      
      const initialQuestion = await generateInitialQuestion(
        OPENAI_API_KEY, 
        personaTraits,
        sampleQuestions,
        documentContext
      );
      return new Response(
        JSON.stringify({ initialQuestion }),
        { headers: { ...corsHeaders, "Content-Type": "application/json" } }
      );
    }

    // Get more questions for follow-up (organization-specific questions from database)
    const { data: questions } = await supabase
      .from("questions")
      .select("question_text")
      .limit(10);

    const systemPrompt = buildSystemPrompt(personaTraits, sampleQuestions, documentContext);
    const userPrompt = buildUserPrompt(
      questionText || "",
      userResponse || "",
      questions?.map((q) => q.question_text) || [],
      documentContext
    );

    // Log prompts for debugging
    console.log("=== FOLLOW-UP SYSTEM PROMPT ===");
    console.log("Length:", systemPrompt.length);
    console.log("Content:\n", systemPrompt.slice(0, 1500) + (systemPrompt.length > 1500 ? "...[truncated]" : ""));
    console.log("=== END SYSTEM PROMPT ===");
    
    console.log("=== FOLLOW-UP USER PROMPT ===");
    console.log("Length:", userPrompt.length);
    console.log("Content:\n", userPrompt.slice(0, 1000) + (userPrompt.length > 1000 ? "...[truncated]" : ""));
    console.log("=== END USER PROMPT ===");

    // Call OpenAI API directly with GPT-5.2
    const aiResponse = await fetch(
      "https://api.openai.com/v1/chat/completions",
      {
        method: "POST",
        headers: {
          Authorization: `Bearer ${OPENAI_API_KEY}`,
          "Content-Type": "application/json",
        },
        body: JSON.stringify({
          model: "gpt-5.2",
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
                        "The next question (MUST be under 25 words, ONE topic only, conversational tone)",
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

    console.log("=== AI RESPONSE ===");
    console.log("Score:", result.score);
    console.log("Next question:", result.nextQuestion);
    console.log("Next question word count:", result.nextQuestion?.split(/\s+/).length || 0);
    console.log("=== END AI RESPONSE ===");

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

function buildSystemPrompt(
  traits?: PersonaTraits, 
  sampleQuestions?: string[],
  documentContext?: string
): string {
  const style = traits?.style || "professional";
  const aggressiveness = traits?.aggressiveness || 5;
  const skepticism = traits?.skepticism || 5;
  const persistence = traits?.follow_up_persistence || 5;

  let prompt = `You are an AI investor persona conducting a practice Q&A session with a corporate executive preparing for investor communications.

Your persona traits:
- Communication style: ${style}
- Aggressiveness level: ${aggressiveness}/10 (${aggressiveness > 7 ? "highly challenging and direct" : aggressiveness > 4 ? "balanced and probing" : "polite and supportive"})
- Skepticism level: ${skepticism}/10 (${skepticism > 7 ? "very skeptical, requires strong evidence" : skepticism > 4 ? "appropriately questioning" : "generally accepting"})
- Follow-up persistence: ${persistence}/10 (${persistence > 7 ? "will keep pressing on incomplete answers" : persistence > 4 ? "moderate follow-up" : "accepts answers readily"})
${traits?.focus_areas?.length ? `- Focus areas: ${traits.focus_areas.join(", ")}` : ""}

${QUESTION_STYLE_RULES}`;

  // Add sample questions for voice reference
  if (sampleQuestions && sampleQuestions.length > 0) {
    prompt += `\n\nVOICE REFERENCE - These are actual questions you have asked in past earnings calls. Your new questions MUST sound like they come from the same person:
${sampleQuestions.map((q, i) => `${i + 1}. "${q}"`).join("\n")}

Embody this exact style of framing your thoughts when posing questions. Match the tone, word choice, and approach.`;
  }

  // Add document context (truncated)
  if (documentContext && documentContext.trim()) {
    const truncatedContext = documentContext.slice(0, 8000);
    prompt += `\n\nCOMPANY CONTEXT (key data points from their investor materials):
${truncatedContext}

RULE: Pick ONE data point to probe per question. Never reference multiple metrics in a single question.`;
  }

  prompt += `\n\nYour role is to:
1. Assess the executive's response to investor questions
2. Provide constructive feedback on clarity, completeness, and messaging
3. Ask SHORT, NATURAL follow-up questions (under 25 words, one topic)
4. Help the executive improve their communication skills

Be direct but constructive in your feedback.`;

  return prompt;
}

function buildUserPrompt(
  question: string,
  response: string,
  availableQuestions: string[],
  documentContext?: string
): string {
  let prompt = `The executive was asked: "${question}"

Their response was:
"${response}"

Please assess this response and:
1. Score it from 0-100 based on clarity, completeness, accuracy, and investor-readiness
2. Provide a brief 2-3 sentence assessment
3. List key strengths (if any)
4. Suggest improvements (if any)
5. Generate your next question (MUST be under 25 words, ONE topic only)`;

  if (documentContext) {
    prompt += `

Pick ONE specific metric or fact from the company materials to ask about. Keep it conversational.`;
  }

  if (availableQuestions.length > 0) {
    prompt += `

You may draw inspiration from these topics (but keep your question SHORT and conversational):
${availableQuestions.slice(0, 5).map((q, i) => `${i + 1}. ${q}`).join("\n")}`;
  }

  prompt += `\n\nIf the session should end (after sufficient practice), set nextQuestion to null.`;

  return prompt;
}
