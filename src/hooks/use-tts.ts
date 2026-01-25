import { useState, useRef, useCallback } from "react";

interface UseTTSOptions {
  onError?: (error: string) => void;
  onComplete?: () => void;
}

export function useTTS(options?: UseTTSOptions) {
  const [isPlaying, setIsPlaying] = useState(false);
  const [isLoading, setIsLoading] = useState(false);
  const audioRef = useRef<HTMLAudioElement | null>(null);
  const abortControllerRef = useRef<AbortController | null>(null);

  const stop = useCallback(() => {
    // Abort any pending fetch
    if (abortControllerRef.current) {
      abortControllerRef.current.abort();
      abortControllerRef.current = null;
    }
    // Stop any currently playing audio
    if (audioRef.current) {
      audioRef.current.pause();
      audioRef.current.currentTime = 0;
      audioRef.current = null;
    }
    setIsPlaying(false);
    setIsLoading(false);
  }, []);

  const speak = useCallback(async (text: string, gender: "male" | "female" = "female") => {
    if (!text.trim()) return;
    
    // Stop any currently playing/loading audio
    stop();
    
    setIsLoading(true);
    
    // Create abort controller for this request
    const abortController = new AbortController();
    abortControllerRef.current = abortController;
    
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
          signal: abortController.signal,
        }
      );

      // Check if request was aborted
      if (abortController.signal.aborted) return;

      if (!response.ok) {
        const errorData = await response.json();
        throw new Error(errorData.error || "TTS request failed");
      }

      const data = await response.json();
      
      // Check if request was aborted while waiting for response
      if (abortController.signal.aborted) return;
      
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
        // Call onComplete when audio finishes playing
        options?.onComplete?.();
      };
      
      audio.onerror = () => {
        setIsPlaying(false);
        audioRef.current = null;
        // Silently fail for playback errors
        console.warn("Audio playback error");
      };
      
      setIsLoading(false);
      setIsPlaying(true);
      await audio.play();
      
    } catch (error: unknown) {
      // Don't show errors for aborted requests
      if (error instanceof Error && error.name === "AbortError") {
        return;
      }
      const message = error instanceof Error ? error.message : "TTS failed";
      console.warn("TTS error:", message);
      // Only call onError for non-timeout errors
      if (!message.includes("timeout")) {
        options?.onError?.(message);
      }
    } finally {
      setIsLoading(false);
      abortControllerRef.current = null;
    }
  }, [stop, options]);

  return {
    speak,
    stop,
    isPlaying,
    isLoading,
  };
}
