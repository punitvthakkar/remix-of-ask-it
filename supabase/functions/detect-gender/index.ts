import { serve } from "https://deno.land/std@0.168.0/http/server.ts";

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
};

serve(async (req) => {
  if (req.method === "OPTIONS") {
    return new Response(null, { headers: corsHeaders });
  }

  try {
    const { name } = await req.json();
    
    if (!name || typeof name !== "string") {
      return new Response(
        JSON.stringify({ error: "Name is required" }),
        { status: 400, headers: { ...corsHeaders, "Content-Type": "application/json" } }
      );
    }

    const LOVABLE_API_KEY = Deno.env.get("LOVABLE_API_KEY");
    if (!LOVABLE_API_KEY) {
      throw new Error("LOVABLE_API_KEY is not configured");
    }

    console.log(`Detecting gender for name: ${name}`);

    const response = await fetch("https://ai.gateway.lovable.dev/v1/chat/completions", {
      method: "POST",
      headers: {
        Authorization: `Bearer ${LOVABLE_API_KEY}`,
        "Content-Type": "application/json",
      },
      body: JSON.stringify({
        model: "google/gemini-3-flash-preview",
        messages: [
          {
            role: "system",
            content: "You are a gender classification assistant. Given a person's name, determine if it is typically male or female. Respond with ONLY 'male' or 'female' - nothing else. If uncertain, make your best guess based on the name's cultural and linguistic origins."
          },
          {
            role: "user",
            content: `What is the typical gender for the name: "${name}"? Reply with only "male" or "female".`
          }
        ],
        max_tokens: 10,
        temperature: 0,
      }),
    });

    if (!response.ok) {
      if (response.status === 429) {
        return new Response(
          JSON.stringify({ error: "Rate limited, please try again later", gender: "female" }),
          { status: 429, headers: { ...corsHeaders, "Content-Type": "application/json" } }
        );
      }
      const errorText = await response.text();
      console.error("AI gateway error:", response.status, errorText);
      // Default to female on error
      return new Response(
        JSON.stringify({ gender: "female", source: "fallback" }),
        { headers: { ...corsHeaders, "Content-Type": "application/json" } }
      );
    }

    const data = await response.json();
    const content = data.choices?.[0]?.message?.content?.trim().toLowerCase() || "";
    
    // Parse the response - should be just "male" or "female"
    let gender: "male" | "female" = "female";
    if (content.includes("male") && !content.includes("female")) {
      gender = "male";
    } else if (content.includes("female")) {
      gender = "female";
    }

    console.log(`Gender detected for "${name}": ${gender}`);

    return new Response(
      JSON.stringify({ gender, source: "gpt" }),
      { headers: { ...corsHeaders, "Content-Type": "application/json" } }
    );
  } catch (error: unknown) {
    console.error("Error detecting gender:", error);
    const message = error instanceof Error ? error.message : "Unknown error";
    // Default to female on any error
    return new Response(
      JSON.stringify({ gender: "female", source: "fallback", error: message }),
      { headers: { ...corsHeaders, "Content-Type": "application/json" } }
    );
  }
});
