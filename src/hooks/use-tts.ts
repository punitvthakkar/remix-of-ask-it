import { useState, useRef, useCallback } from "react";
import { supabase } from "@/integrations/supabase/client";

interface UseTTSOptions {
  onError?: (error: string) => void;
}

export function useTTS(options?: UseTTSOptions) {
  const [isPlaying, setIsPlaying] = useState(false);
  const [isLoading, setIsLoading] = useState(false);
  const audioRef = useRef<HTMLAudioElement | null>(null);

  const stop = useCallback(() => {
    if (audioRef.current) {
      audioRef.current.pause();
      audioRef.current.currentTime = 0;
      audioRef.current = null;
    }
    setIsPlaying(false);
  }, []);

  const speak = useCallback(async (text: string, gender: "male" | "female" = "female") => {
    if (!text.trim()) return;
    
    // Stop any currently playing audio
    stop();
    
    setIsLoading(true);
    
    try {
      const response = await fetch(
        `${import.meta.env.VITE_SUPABASE_URL}/functions/v1/text-to-speech`,
        {
          method: "POST",
          headers: {
            "Content-Type": "application/json",
            "apikey": import.meta.env.VITE_SUPABASE_PUBLISHABLE_KEY,
            "Authorization": `Bearer ${import.meta.env.VITE_SUPABASE_PUBLISHABLE_KEY}`,
          },
          body: JSON.stringify({ text, gender }),
        }
      );

      if (!response.ok) {
        const errorData = await response.json();
        throw new Error(errorData.error || "TTS request failed");
      }

      const data = await response.json();
      
      let audioUrl: string;
      
      if (data.audioUrl) {
        // Direct URL to audio file
        audioUrl = data.audioUrl;
      } else if (data.audioBase64) {
        // Base64 encoded audio - use data URI
        const format = data.format || "wav";
        audioUrl = `data:audio/${format};base64,${data.audioBase64}`;
      } else {
        throw new Error("No audio data received");
      }

      const audio = new Audio(audioUrl);
      audioRef.current = audio;
      
      audio.onended = () => {
        setIsPlaying(false);
        audioRef.current = null;
      };
      
      audio.onerror = () => {
        setIsPlaying(false);
        audioRef.current = null;
        options?.onError?.("Failed to play audio");
      };
      
      setIsPlaying(true);
      await audio.play();
      
    } catch (error: unknown) {
      const message = error instanceof Error ? error.message : "TTS failed";
      console.error("TTS error:", message);
      options?.onError?.(message);
    } finally {
      setIsLoading(false);
    }
  }, [stop, options]);

  return {
    speak,
    stop,
    isPlaying,
    isLoading,
  };
}
