import { serve } from "https://deno.land/std@0.168.0/http/server.ts";

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
};

interface TTSRequest {
  text: string;
  gender: "male" | "female";
}

serve(async (req) => {
  if (req.method === "OPTIONS") {
    return new Response(null, { headers: corsHeaders });
  }

  try {
    const { text, gender } = (await req.json()) as TTSRequest;

    if (!text) {
      return new Response(
        JSON.stringify({ error: "Text is required" }),
        { status: 400, headers: { ...corsHeaders, "Content-Type": "application/json" } }
      );
    }

    // Select API key and voice based on gender
    const apiKey = gender === "male" 
      ? Deno.env.get("RUNPOD_TTS_MALE_KEY")
      : Deno.env.get("RUNPOD_TTS_FEMALE_KEY");
    
    const voice = gender === "male" ? "dylan" : "lucy";

    if (!apiKey) {
      console.error(`Missing API key for gender: ${gender}`);
      return new Response(
        JSON.stringify({ error: "TTS API key not configured" }),
        { status: 500, headers: { ...corsHeaders, "Content-Type": "application/json" } }
      );
    }

    console.log(`Starting TTS for ${gender} voice (${voice}), text length: ${text.length}`);

    // Submit the job to RunPod
    const runResponse = await fetch("https://api.runpod.ai/v2/chatterbox-turbo/run", {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        "Authorization": `Bearer ${apiKey}`,
      },
      body: JSON.stringify({
        input: {
          prompt: text,
          voice: voice,
          format: "wav",
        },
      }),
    });

    if (!runResponse.ok) {
      const errorText = await runResponse.text();
      console.error("RunPod run error:", errorText);
      return new Response(
        JSON.stringify({ error: "Failed to start TTS job" }),
        { status: 500, headers: { ...corsHeaders, "Content-Type": "application/json" } }
      );
    }

    const runData = await runResponse.json();
    const jobId = runData.id;
    
    console.log(`Job submitted: ${jobId}, status: ${runData.status}`);

    // Poll for completion (RunPod async endpoint)
    // RunPod cold starts can take 30-60+ seconds
    let attempts = 0;
    const maxAttempts = 120; // 120 seconds max wait for cold starts
    const pollInterval = 1000;
    
    while (attempts < maxAttempts) {
      const statusResponse = await fetch(`https://api.runpod.ai/v2/chatterbox-turbo/status/${jobId}`, {
        headers: {
          "Authorization": `Bearer ${apiKey}`,
        },
      });

      if (!statusResponse.ok) {
        console.error("Status check failed:", statusResponse.status);
        attempts++;
        await new Promise(r => setTimeout(r, pollInterval));
        continue;
      }

      const statusData = await statusResponse.json();
      
      // Only log every 10 seconds to reduce noise
      if (attempts % 10 === 0) {
        console.log(`Job ${jobId} status: ${statusData.status} (attempt ${attempts})`);
      }

      if (statusData.status === "COMPLETED") {
        // The output contains the audio data
        const audioData = statusData.output;
        
        if (audioData) {
          // If it's base64 encoded audio
          if (typeof audioData === "string") {
            return new Response(
              JSON.stringify({ audioBase64: audioData, format: "wav" }),
              { headers: { ...corsHeaders, "Content-Type": "application/json" } }
            );
          }
          // If it's an object with audio URL or data
          if (audioData.audio_url) {
            return new Response(
              JSON.stringify({ audioUrl: audioData.audio_url }),
              { headers: { ...corsHeaders, "Content-Type": "application/json" } }
            );
          }
          if (audioData.audio) {
            return new Response(
              JSON.stringify({ audioBase64: audioData.audio, format: "wav" }),
              { headers: { ...corsHeaders, "Content-Type": "application/json" } }
            );
          }
        }
        
        return new Response(
          JSON.stringify({ error: "No audio data in response", raw: audioData }),
          { status: 500, headers: { ...corsHeaders, "Content-Type": "application/json" } }
        );
      }

      if (statusData.status === "FAILED") {
        console.error("TTS job failed:", statusData.error);
        return new Response(
          JSON.stringify({ error: "TTS generation failed", details: statusData.error }),
          { status: 500, headers: { ...corsHeaders, "Content-Type": "application/json" } }
        );
      }

      // Still in progress, wait and retry
      attempts++;
      await new Promise(r => setTimeout(r, pollInterval));
    }

    return new Response(
      JSON.stringify({ error: "TTS job timed out" }),
      { status: 504, headers: { ...corsHeaders, "Content-Type": "application/json" } }
    );

  } catch (error: unknown) {
    console.error("TTS error:", error);
    const errorMessage = error instanceof Error ? error.message : "Unknown error";
    return new Response(
      JSON.stringify({ error: errorMessage }),
      { status: 500, headers: { ...corsHeaders, "Content-Type": "application/json" } }
    );
  }
});
