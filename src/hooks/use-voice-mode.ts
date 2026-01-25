import { useState, useRef, useCallback, useEffect } from "react";

interface UseVoiceModeOptions {
  silenceTimeout?: number; // Milliseconds of silence before auto-submit (default: 3000)
  onTranscript?: (text: string) => void;
  onSilenceTimeout?: (text: string) => void;
  onError?: (error: string) => void;
}

export function useVoiceMode(options: UseVoiceModeOptions = {}) {
  const { 
    silenceTimeout = 3000, 
    onTranscript, 
    onSilenceTimeout,
    onError 
  } = options;

  const [isListening, setIsListening] = useState(false);
  const [transcript, setTranscript] = useState("");
  const [isWaitingForSilence, setIsWaitingForSilence] = useState(false);
  
  const recognitionRef = useRef<any>(null);
  const silenceTimerRef = useRef<NodeJS.Timeout | null>(null);
  const accumulatedTranscriptRef = useRef("");
  const lastSpeechTimeRef = useRef<number>(0);

  // Clear the silence timer
  const clearSilenceTimer = useCallback(() => {
    if (silenceTimerRef.current) {
      clearTimeout(silenceTimerRef.current);
      silenceTimerRef.current = null;
    }
    setIsWaitingForSilence(false);
  }, []);

  // Start the silence timer
  const startSilenceTimer = useCallback(() => {
    clearSilenceTimer();
    setIsWaitingForSilence(true);
    
    silenceTimerRef.current = setTimeout(() => {
      const finalTranscript = accumulatedTranscriptRef.current.trim();
      if (finalTranscript && onSilenceTimeout) {
        console.log("Silence timeout - submitting:", finalTranscript);
        onSilenceTimeout(finalTranscript);
      }
      // Stop listening after silence timeout triggers
      stopListening();
    }, silenceTimeout);
  }, [silenceTimeout, onSilenceTimeout, clearSilenceTimer]);

  // Stop listening
  const stopListening = useCallback(() => {
    clearSilenceTimer();
    if (recognitionRef.current) {
      recognitionRef.current.stop();
      recognitionRef.current = null;
    }
    setIsListening(false);
    setIsWaitingForSilence(false);
    accumulatedTranscriptRef.current = "";
    setTranscript("");
  }, [clearSilenceTimer]);

  // Start listening
  const startListening = useCallback(() => {
    if (!("webkitSpeechRecognition" in window || "SpeechRecognition" in window)) {
      onError?.("Voice input is not supported in this browser");
      return;
    }

    // Reset state
    accumulatedTranscriptRef.current = "";
    setTranscript("");
    lastSpeechTimeRef.current = Date.now();

    const SpeechRecognition =
      (window as any).webkitSpeechRecognition || (window as any).SpeechRecognition;
    const recognition = new SpeechRecognition();
    
    recognition.continuous = true;
    recognition.interimResults = true; // Enable interim results for silence detection
    recognition.lang = "en-US";

    recognition.onresult = (event: any) => {
      let interimTranscript = "";
      let finalTranscript = "";

      for (let i = event.resultIndex; i < event.results.length; i++) {
        const result = event.results[i];
        if (result.isFinal) {
          finalTranscript += result[0].transcript;
        } else {
          interimTranscript += result[0].transcript;
        }
      }

      // Update last speech time when we get results
      lastSpeechTimeRef.current = Date.now();
      
      // Reset silence timer on any speech
      clearSilenceTimer();

      if (finalTranscript) {
        // Accumulate final results
        accumulatedTranscriptRef.current += (accumulatedTranscriptRef.current ? " " : "") + finalTranscript.trim();
        setTranscript(accumulatedTranscriptRef.current);
        onTranscript?.(accumulatedTranscriptRef.current);
        
        // Start silence timer after final result
        startSilenceTimer();
      } else if (interimTranscript) {
        // Show interim results but don't accumulate
        const display = accumulatedTranscriptRef.current + (accumulatedTranscriptRef.current ? " " : "") + interimTranscript;
        setTranscript(display);
      }
    };

    recognition.onerror = (event: any) => {
      console.error("Speech recognition error:", event.error);
      if (event.error !== "aborted" && event.error !== "no-speech") {
        onError?.(`Voice recognition error: ${event.error}`);
      }
      stopListening();
    };

    recognition.onend = () => {
      // Only clean up if we didn't manually stop
      if (recognitionRef.current) {
        // Check if we have accumulated transcript and enough silence has passed
        const timeSinceLastSpeech = Date.now() - lastSpeechTimeRef.current;
        const finalTranscript = accumulatedTranscriptRef.current.trim();
        
        if (finalTranscript && timeSinceLastSpeech >= silenceTimeout) {
          console.log("Recognition ended with silence - submitting:", finalTranscript);
          onSilenceTimeout?.(finalTranscript);
        }
        
        setIsListening(false);
        recognitionRef.current = null;
      }
    };

    recognitionRef.current = recognition;
    recognition.start();
    setIsListening(true);
    
    console.log("Voice mode started - listening...");
  }, [onError, onTranscript, onSilenceTimeout, silenceTimeout, clearSilenceTimer, startSilenceTimer, stopListening]);

  // Cleanup on unmount
  useEffect(() => {
    return () => {
      clearSilenceTimer();
      if (recognitionRef.current) {
        recognitionRef.current.stop();
        recognitionRef.current = null;
      }
    };
  }, [clearSilenceTimer]);

  return {
    isListening,
    transcript,
    isWaitingForSilence,
    startListening,
    stopListening,
  };
}
