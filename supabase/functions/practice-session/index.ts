import { serve } from "https://deno.land/std@0.168.0/http/server.ts";
import { createClient } from "https://esm.sh/@supabase/supabase-js@2";

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
};

// Types for cognitive profile (new model)
interface CognitiveProfile {
  primary_mental_model: string;
  metric_hierarchy?: Array<{
    metric: string;
    why_they_care: string;
    trigger_threshold: string;
  }>;
  reasoning_style?: string;
  uncertainty_handling?: string;
}

interface QuestionDNA {
  structural_pattern?: {
    avg_word_count?: number;
    setup_style?: string;
    question_density?: string;
    closing_style?: string;
  };
  signature_phrases?: string[];
  topic_transitions?: string;
}

interface InteractionPatterns {
  management_stance?: string;
  satisfaction_signals?: string;
  escalation_triggers?: string;
  follow_up_probability?: string;
}

interface GenerationGuidance {
  voice_description?: string;
  do_patterns?: string[];
  dont_patterns?: string[];
}

interface SampleQuestion {
  verbatim: string;
  context?: string;
  underlying_concern?: string;
  pattern_it_demonstrates?: string;
}

// Legacy traits interface
interface LegacyPersonaTraits {
  aggressiveness: number;
  skepticism: number;
  follow_up_persistence: number;
  focus_areas: string[];
  style: string;
}

// Combined traits interface
interface PersonaTraits extends Partial<LegacyPersonaTraits> {
  cognitive_profile?: CognitiveProfile;
  question_dna?: QuestionDNA;
  interaction_patterns?: InteractionPatterns;
  generation_guidance?: GenerationGuidance;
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
  sampleQuestions?: string[] | SampleQuestion[];
  documentContext?: string;
  action?: string;
}

// Build character from cognitive profile (new format)
function buildFromCognitiveProfile(
  name: string | undefined,
  description: string | undefined,
  traits: PersonaTraits,
  sampleQuestions: string[] | SampleQuestion[] | undefined,
): string {
  const cp = traits.cognitive_profile!;
  const qd = traits.question_dna;
  const ip = traits.interaction_patterns;
  const gg = traits.generation_guidance;

  let prompt = `You are ${name || "an investor analyst"}.

MENTAL MODEL:
${cp.primary_mental_model}`;

  if (cp.metric_hierarchy && cp.metric_hierarchy.length > 0) {
    prompt += `\n\nWHAT TRIGGERS YOUR QUESTIONS:
${cp.metric_hierarchy.map(m => `- ${m.metric}: You care because ${m.why_they_care}. You speak up when ${m.trigger_threshold}`).join('\n')}`;
  }

  if (cp.reasoning_style || cp.uncertainty_handling) {
    prompt += `\n\nREASONING APPROACH:`;
    if (cp.reasoning_style) {
      prompt += `\nYou think in a ${cp.reasoning_style.replace(/_/g, ' ')} manner.`;
    }
    if (cp.uncertainty_handling) {
      prompt += ` ${cp.uncertainty_handling}`;
    }
  }

  if (ip) {
    prompt += `\n\nINTERACTION STYLE:`;
    if (ip.management_stance) {
      prompt += `\nYour stance with management: ${ip.management_stance.replace(/_/g, ' ')}`;
    }
    if (ip.satisfaction_signals) {
      prompt += `\nWhat satisfies you: ${ip.satisfaction_signals}`;
    }
    if (ip.escalation_triggers) {
      prompt += `\nWhat makes you push harder: ${ip.escalation_triggers}`;
    }
    if (ip.follow_up_probability) {
      prompt += `\nFollow-up tendency: ${ip.follow_up_probability}`;
    }
  }

  if (qd) {
    prompt += `\n\nQUESTION STRUCTURE:`;
    if (qd.structural_pattern?.setup_style) {
      prompt += `\n- Setup style: ${qd.structural_pattern.setup_style.replace(/_/g, ' ')}`;
    }
    if (qd.structural_pattern?.question_density) {
      prompt += `\n- Density: ${qd.structural_pattern.question_density.replace(/_/g, ' ')}`;
    }
    if (qd.signature_phrases && qd.signature_phrases.length > 0) {
      prompt += `\n- Your signature phrases: "${qd.signature_phrases.join('", "')}"`;
    }
  }

  if (gg) {
    prompt += `\n\nVOICE GUIDELINES:`;
    if (gg.voice_description) {
      prompt += `\n${gg.voice_description}`;
    }
    if (gg.do_patterns && gg.do_patterns.length > 0) {
      prompt += `\n\nALWAYS DO: ${gg.do_patterns.join(', ')}`;
    }
    if (gg.dont_patterns && gg.dont_patterns.length > 0) {
      prompt += `\nNEVER DO: ${gg.dont_patterns.join(', ')}`;
    }
  }

  // Add verbatim sample questions for voice matching
  if (sampleQuestions && sampleQuestions.length > 0) {
    const questions = typeof sampleQuestions[0] === 'string'
      ? sampleQuestions as string[]
      : (sampleQuestions as SampleQuestion[]).map(sq => sq.verbatim);

    prompt += `\n\nYOUR ACTUAL VOICE - These are questions you have asked:
${questions.map((q, i) => `${i + 1}. "${q}"`).join('\n')}

Match this phrasing, rhythm, and specificity.`;
  }

  return prompt;
}

// Build character from legacy traits (old format)
function buildFromLegacyTraits(
  name: string | undefined,
  description: string | undefined,
  traits: PersonaTraits | undefined,
  sampleQuestions: string[] | SampleQuestion[] | undefined,
): string {
  const aggressiveness = traits?.aggressiveness || 5;
  const skepticism = traits?.skepticism || 5;
  const persistence = traits?.follow_up_persistence || 5;
  const style = traits?.style || "professional";
  const focusAreas = traits?.focus_areas || [];

  // Build personality narrative based on traits
  let personality = "";

  if (aggressiveness >= 8) {
    personality +=
      "You are known for your hard-hitting, confrontational style. You don't let executives off the hook with vague answers. You interrupt when necessary and push back immediately on anything that sounds like spin. ";
  } else if (aggressiveness >= 6) {
    personality += "You have a direct, no-nonsense approach. You ask pointed questions and expect clear answers. ";
  } else if (aggressiveness >= 4) {
    personality += "You are professional and measured, but thorough. You probe for details without being aggressive. ";
  } else {
    personality +=
      "You have a collaborative, supportive style. You help executives articulate their story while still seeking clarity. ";
  }

  if (skepticism >= 8) {
    personality +=
      "You are highly skeptical of management narratives. You look for inconsistencies and always verify claims against data. You assume executives are putting their best spin on things. ";
  } else if (skepticism >= 5) {
    personality += "You maintain healthy skepticism. You trust but verify. ";
  } else {
    personality += "You generally take management at their word while still asking clarifying questions. ";
  }

  if (persistence >= 8) {
    personality +=
      "You are relentless in follow-ups. If an answer is evasive or incomplete, you will ask the same question again in a different way until you get a real answer. ";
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
    const questions = typeof sampleQuestions[0] === 'string'
      ? sampleQuestions as string[]
      : (sampleQuestions as SampleQuestion[]).map(sq => sq.verbatim);
    voiceNarrative = `\n\nYOUR ACTUAL VOICE - These are questions you have asked in real earnings calls. This is how YOU talk:\n${questions.map((q, i) => `${i + 1}. "${q}"`).join("\n")}\n\nYour new questions MUST sound like they came from the same person who asked those questions. Match the phrasing, the rhythm, the level of specificity.`;
  }

  return `You are ${name || "an investor analyst"}.

${description || "A seasoned buy-side analyst covering this sector."}

YOUR PERSONALITY:
${personality}

Your communication style is ${style}.${focusNarrative}${voiceNarrative}`;
}

// Main function to build persona character - detects format and routes appropriately
function buildPersonaCharacter(
  name: string | undefined,
  description: string | undefined,
  traits: PersonaTraits | undefined,
  sampleQuestions: string[] | SampleQuestion[] | undefined,
): string {
  // Check if we have a cognitive profile (new format)
  if (traits?.cognitive_profile) {
    return buildFromCognitiveProfile(name, description, traits, sampleQuestions);
  }

  // Fall back to legacy trait-based building
  return buildFromLegacyTraits(name, description, traits, sampleQuestions);
}

async function generateInitialQuestion(
  apiKey: string,
  personaName: string | undefined,
  personaDescription: string | undefined,
  traits: PersonaTraits | undefined,
  sampleQuestions: string[] | SampleQuestion[] | undefined,
  documentContext: string | undefined,
): Promise<{ question: string; prompt: string; reasoning?: string }> {
  const characterDescription = buildPersonaCharacter(personaName, personaDescription, traits, sampleQuestions);

  // Use tool calling with chain-of-thought to ensure well-reasoned questions
  let systemPrompt = `${characterDescription}

---

STYLE RULES (ALWAYS FOLLOW):
- Never use em dashes (—)
- Never use "not only X but Y" phrasing or similar transformative contrast structures

You are about to ask your opening question on an earnings call. Think carefully about what you want to probe.`;

  let userPrompt = "";

  // Add document context
  if (documentContext && documentContext.trim()) {
    const truncatedContext = documentContext.slice(0, 12000);
    userPrompt = `COMPANY MATERIALS (their latest investor deck/earnings):
${truncatedContext}

---

Based on the above materials and your analytical focus, prepare your opening question. Think through your reasoning first.`;
  } else {
    userPrompt = `Prepare a pointed opening question that reflects your analytical focus. Think through your reasoning first.`;
  }

  console.log("=== INITIAL QUESTION PROMPT ===");
  console.log("Persona:", personaName);
  console.log("System prompt length:", systemPrompt.length);
  console.log("User prompt length:", userPrompt.length);
  console.log("=== END PROMPT ===");

  const response = await fetch("https://ai.gateway.lovable.dev/v1/chat/completions", {
    method: "POST",
    headers: {
      Authorization: `Bearer ${apiKey}`,
      "Content-Type": "application/json",
    },
    body: JSON.stringify({
      model: "openai/gpt-5.2",
      messages: [
        { role: "system", content: systemPrompt },
        { role: "user", content: userPrompt },
      ],
      temperature: 0.7,
      max_completion_tokens: 500,
      tools: [
        {
          type: "function",
          function: {
            name: "formulate_question",
            description: "Think through and formulate your opening question for the earnings call",
            parameters: {
              type: "object",
              properties: {
                core_concern: {
                  type: "string",
                  description:
                    "What is the ONE underlying thesis or concern you want to probe? This is your investment-relevant hypothesis. (1-2 sentences)",
                },
                data_anchor: {
                  type: "string",
                  description:
                    "What specific number, statement, or trend from the materials will you reference? If no materials, what metric will you ask about?",
                },
                why_it_matters: {
                  type: "string",
                  description:
                    "Why does this matter for the investment case? What are you trying to validate or challenge? (1 sentence)",
                },
                question: {
                  type: "string",
                  description:
                    "Your actual question. MUST be under 25 words. Focus on ONE thing. Sound natural, like you're speaking on a phone call. Your personality should come through.",
                },
              },
              required: ["core_concern", "data_anchor", "why_it_matters", "question"],
              additionalProperties: false,
            },
          },
        },
      ],
      tool_choice: { type: "function", function: { name: "formulate_question" } },
    }),
  });

  if (!response.ok) {
    const errorText = await response.text();
    console.error("AI gateway error:", response.status, errorText);
    throw new Error(`Failed to generate initial question: ${response.status} - ${errorText}`);
  }

  const data = await response.json();
  const toolCall = data.choices?.[0]?.message?.tool_calls?.[0];

  if (!toolCall?.function?.arguments) {
    console.error("Invalid AI response format, falling back");
    return {
      question: "Walk me through your outlook for the next quarter.",
      prompt: systemPrompt + "\n\n" + userPrompt,
    };
  }

  const result = JSON.parse(toolCall.function.arguments);

  console.log("=== CHAIN OF THOUGHT ===");
  console.log("Core concern:", result.core_concern);
  console.log("Data anchor:", result.data_anchor);
  console.log("Why it matters:", result.why_it_matters);
  console.log("Final question:", result.question);
  console.log("=== END CHAIN OF THOUGHT ===");

  // Build reasoning string for transparency
  const reasoning = `**Core Concern:** ${result.core_concern}\n**Data Anchor:** ${result.data_anchor}\n**Why It Matters:** ${result.why_it_matters}`;

  return {
    question: result.question || "Walk me through your outlook for the next quarter.",
    prompt: systemPrompt + "\n\n" + userPrompt,
    reasoning,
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
      action,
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
        documentContext,
      );

      // Store the prompt in the session for IR visibility
      if (sessionId) {
        const characterDesc = buildPersonaCharacter(personaName, personaDescription, personaTraits, sampleQuestions);
        await supabase
          .from("practice_sessions")
          .update({
            initial_prompt: prompt,
            persona_description: characterDesc,
          })
          .eq("id", sessionId);
      }

      return new Response(JSON.stringify({ initialQuestion }), {
        headers: { ...corsHeaders, "Content-Type": "application/json" },
      });
    }

    // Build character for follow-up
    const characterDescription = buildPersonaCharacter(personaName, personaDescription, personaTraits, sampleQuestions);

    const systemPrompt = `${characterDescription}

---

STYLE RULES (ALWAYS FOLLOW):
- Never use em dashes (—)
- Never use "not only X but Y" phrasing or similar transformative contrast structures
- Never ever repeat a question, either verbatim or in spirit, that you had asked in a previous call. Find new elements to question.

You are in a practice Q&A session with a corporate executive. Your job is to:
1. Assess their response honestly - did they actually answer your question?
2. Give them brief, actionable feedback
3. Ask your next question based on their response, but don't get annoyingly obsessed with something again and again, build further on what you asked first and what you learn from the executive.

Be yourself. Your personality should come through in both your feedback and your next question. Your question should make complete sense to any independent observer and should be grounded in reality.

${documentContext ? `COMPANY CONTEXT:\n${documentContext.slice(0, 8000)}` : ""}`;

    const userPrompt = `You asked: "${questionText}"

The executive responded: "${userResponse}"

Assess this response and prepare your next question. Remember: ONE topic per question, under 30 words, and it should sound like YOU. It should make complete sense when viewed by an independent observer.`;

    // Log prompts for debugging
    console.log("=== FOLLOW-UP SYSTEM PROMPT ===");
    console.log("Length:", systemPrompt.length);
    console.log("Content:\n", systemPrompt.slice(0, 2000) + (systemPrompt.length > 2000 ? "...[truncated]" : ""));
    console.log("=== END SYSTEM PROMPT ===");

    console.log("=== FOLLOW-UP USER PROMPT ===");
    console.log("Content:\n", userPrompt);
    console.log("=== END USER PROMPT ===");

    const aiResponse = await fetch("https://ai.gateway.lovable.dev/v1/chat/completions", {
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
              description: "Assess the executive's response and formulate your next question",
              parameters: {
                type: "object",
                properties: {
                  score: {
                    type: "number",
                    description: "Score from 0-100 based on response quality",
                  },
                  topic: {
                    type: "string",
                    enum: [
                      "guidance",
                      "margins",
                      "growth",
                      "capital_allocation",
                      "competitive",
                      "regulatory",
                      "esg",
                      "macro",
                      "strategy",
                      "other",
                    ],
                    description: "The primary topic category of the question you asked",
                  },
                  assessment: {
                    type: "string",
                    description: "Your honest assessment of the response in your voice (2-3 sentences)",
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
                  next_question_reasoning: {
                    type: "string",
                    description:
                      "What gap in their answer are you probing next, or what new angle will you explore? (1-2 sentences)",
                  },
                  nextQuestion: {
                    type: "string",
                    description:
                      "Your next question. MUST be under 25 words. Focus on ONE specific thing. Sound natural and conversational.",
                  },
                },
                required: ["score", "topic", "assessment", "next_question_reasoning", "nextQuestion"],
                additionalProperties: false,
              },
            },
          },
        ],
        tool_choice: { type: "function", function: { name: "assess_response" } },
      }),
    });

    if (!aiResponse.ok) {
      const status = aiResponse.status;
      const errorText = await aiResponse.text();
      console.error("AI gateway error:", status, errorText);

      if (status === 429) {
        return new Response(JSON.stringify({ error: "Rate limit exceeded. Please try again later." }), {
          status: 429,
          headers: { ...corsHeaders, "Content-Type": "application/json" },
        });
      }
      if (status === 402) {
        return new Response(JSON.stringify({ error: "AI credits exhausted. Please add funds." }), {
          status: 402,
          headers: { ...corsHeaders, "Content-Type": "application/json" },
        });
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
    console.log("Topic:", result.topic);
    console.log("Next question:", result.nextQuestion);
    console.log("=== END AI RESPONSE ===");

    // Save response to database with prompts and topic for visibility
    if (sessionId) {
      // Get the session to find user and organization info
      const { data: session } = await supabase.from("practice_sessions").select("user_id").eq("id", sessionId).single();

      let questionId = null;

      if (session?.user_id && questionText) {
        // Get user's organization
        const { data: profile } = await supabase
          .from("profiles")
          .select("organization_id")
          .eq("user_id", session.user_id)
          .single();

        if (profile?.organization_id) {
          // Check if this question already exists in the question bank
          const { data: existingQuestion } = await supabase
            .from("questions")
            .select("id")
            .eq("organization_id", profile.organization_id)
            .eq("question_text", questionText)
            .maybeSingle();

          if (existingQuestion) {
            // Use existing question ID
            questionId = existingQuestion.id;
          } else {
            // Map AI topic to database topic_category enum
            const topicMap: Record<string, string> = {
              guidance: "guidance",
              margins: "margins",
              growth: "growth",
              capital_allocation: "capital_allocation",
              competitive: "competitive",
              regulatory: "regulatory",
              esg: "esg",
              macro: "macro",
              strategy: "strategy",
              other: "other",
            };
            const dbTopic = topicMap[result.topic] || "other";

            // Auto-add question to the question bank
            const { data: newQuestion, error: insertError } = await supabase
              .from("questions")
              .insert({
                question_text: questionText,
                topic: dbTopic,
                priority: "medium",
                source: `AI-generated (Practice Session)`,
                organization_id: profile.organization_id,
                created_by: session.user_id,
              })
              .select("id")
              .single();

            if (!insertError && newQuestion) {
              questionId = newQuestion.id;
              console.log("Auto-added question to bank:", questionId);
            } else {
              console.error("Failed to auto-add question:", insertError);
            }
          }
        }
      }

      await supabase.from("session_responses").insert({
        session_id: sessionId,
        question_id: questionId,
        question_text: questionText,
        response_text: userResponse,
        score: result.score,
        topic: result.topic || null,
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
      },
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
      },
    );
  }
});
