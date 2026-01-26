import { useState, useEffect, useRef, useCallback } from "react";
import { useNavigate, useSearchParams } from "react-router-dom";
import { useQuery } from "@tanstack/react-query";
import {
  Mic,
  MicOff,
  Send,
  ArrowLeft,
  Loader2,
  CheckCircle,
  FileText,
  Volume2,
  VolumeX,
  Headphones,
  Sparkles,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { Textarea } from "@/components/ui/textarea";
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";
import { Badge } from "@/components/ui/badge";
import { Progress } from "@/components/ui/progress";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { useToast } from "@/hooks/use-toast";
import { useTTS } from "@/hooks/use-tts";
import { useVoiceMode } from "@/hooks/use-voice-mode";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/contexts/AuthContext";
import { parsePersonaTraits } from "@/lib/personaUtils";
import type { Persona, Question } from "@/types/database";

interface MessageFeedback {
  score: number;
  assessment: string;
  oneThingToFix?: string;
  subScores?: {
    directness: number;
    dataUsage: number;
    conciseness: number;
    confidence: number;
  };
}

interface Message {
  role: "assistant" | "user";
  content: string;
  feedback?: MessageFeedback;
}

interface PersonaWithSampleQuestions extends Persona {
  sample_questions?: string[];
  gender?: "male" | "female";
}

export function PracticeSessionPage() {
  const navigate = useNavigate();
  const [searchParams] = useSearchParams();
  const { user, profile } = useAuth();
  const { toast } = useToast();
  
  // TTS hook with autoplay state
  const [autoPlayVoice, setAutoPlayVoice] = useState(true);
  const [voiceOnlyMode, setVoiceOnlyMode] = useState(false);
  
  // Ref to track voice mode - needed for TTS callback
  const voiceModeEnabledRef = useRef(false);
  // Ref to hold startVoiceListening function for use in TTS callback
  const startVoiceListeningRef = useRef<(() => void) | null>(null);
  
  // Track if we're waiting for AI response in voice mode
  const [isProcessingVoice, setIsProcessingVoice] = useState(false);

  const personaId = searchParams.get("persona");
  const eventId = searchParams.get("event");
  const mode = searchParams.get("mode") || "full";

  const [messages, setMessages] = useState<Message[]>([]);
  const [input, setInput] = useState("");
  const [isRecording, setIsRecording] = useState(false);
  const [isLoading, setIsLoading] = useState(false);
  const [sessionId, setSessionId] = useState<string | null>(null);
  const [questionCount, setQuestionCount] = useState(0);
  const [showEndDialog, setShowEndDialog] = useState(false);
  const [detectedGender, setDetectedGender] = useState<"male" | "female">("female");
  const [isGenderDetected, setIsGenderDetected] = useState(false);
  const messagesEndRef = useRef<HTMLDivElement>(null);

  // Voice mode hook
  const { 
    isListening: isVoiceListening, 
    transcript: voiceTranscript,
    isWaitingForSilence,
    startListening: startVoiceListening,
    stopListening: stopVoiceListening,
  } = useVoiceMode({
    silenceTimeout: 3000,
    onSilenceTimeout: useCallback((transcript: string) => {
      if (!transcript.trim() || isLoading) return;
      console.log("Voice mode: Silence detected, submitting:", transcript);
      setIsProcessingVoice(true);
      setInput(transcript);
    }, [isLoading]),
    onError: (error) => {
      toast({
        title: "Voice input error",
        description: error,
        variant: "destructive",
      });
    },
  });

  // Keep refs in sync
  useEffect(() => {
    voiceModeEnabledRef.current = voiceOnlyMode;
  }, [voiceOnlyMode]);
  
  useEffect(() => {
    startVoiceListeningRef.current = startVoiceListening;
  }, [startVoiceListening]);

  // Callback when TTS finishes - start listening in voice mode
  const handleTTSComplete = useCallback(() => {
    console.log("TTS complete, voiceModeEnabled:", voiceModeEnabledRef.current);
    if (voiceModeEnabledRef.current && startVoiceListeningRef.current) {
      console.log("Starting voice listening after TTS completed");
      // Small delay to ensure audio is fully stopped before starting mic
      setTimeout(() => {
        startVoiceListeningRef.current?.();
      }, 300);
    }
  }, []);
  
  const { speak, stop, isPlaying, isLoading: isTTSLoading } = useTTS({
    onError: (error) => {
      console.warn("TTS error:", error);
    },
    onComplete: handleTTSComplete,
  });

  // Fetch persona with sample_questions
  const { data: persona } = useQuery({
    queryKey: ["persona", personaId],
    queryFn: async () => {
      if (!personaId) return null;
      const { data, error } = await supabase
        .from("personas")
        .select("*")
        .eq("id", personaId)
        .single();

      if (error) throw error;
      
      return {
        ...data,
        traits: parsePersonaTraits(data.traits),
        sample_questions: data.sample_questions || [],
        gender: (data.gender as "male" | "female") || "female",
      } as PersonaWithSampleQuestions;
    },
    enabled: !!personaId,
    refetchOnWindowFocus: false,
  });

  // Detect gender using GPT when persona is loaded
  useEffect(() => {
    const detectGender = async () => {
      if (!persona?.name) return;
      
      try {
        const response = await supabase.functions.invoke("detect-gender", {
          body: { name: persona.name },
        });
        
        if (response.data?.gender) {
          console.log(`GPT detected gender for ${persona.name}: ${response.data.gender}`);
          setDetectedGender(response.data.gender);
        }
      } catch (error) {
        console.warn("Failed to detect gender, using fallback:", error);
        setDetectedGender("female");
      } finally {
        setIsGenderDetected(true);
      }
    };
    
    detectGender();
  }, [persona?.name]);

  const { data: questions } = useQuery({
    queryKey: ["practice-questions", profile?.organization_id],
    queryFn: async () => {
      if (!profile?.organization_id) return [];
      const { data, error } = await supabase
        .from("questions")
        .select("*")
        .eq("organization_id", profile.organization_id)
        .eq("is_active", true)
        .limit(10);

      if (error) throw error;
      return data as Question[];
    },
    enabled: !!profile?.organization_id,
    refetchOnWindowFocus: false,
  });

  // Fetch event materials
  const { data: eventMaterials } = useQuery({
    queryKey: ["event-materials", eventId],
    queryFn: async () => {
      if (!eventId) return [];
      const { data, error } = await supabase
        .from("event_materials")
        .select("id, name, file_path, file_type")
        .eq("event_id", eventId);

      if (error) throw error;
      return data || [];
    },
    enabled: !!eventId,
    refetchOnWindowFocus: false,
  });

  // Fetch or extract document context (cached with React Query)
  const { data: documentContext = "", isLoading: isExtractingDocs } = useQuery({
    queryKey: ["document-context", eventId, eventMaterials?.map(m => m.id).join(",")],
    queryFn: async () => {
      if (!eventMaterials || eventMaterials.length === 0) return "";

      const summaries: string[] = [];

      for (const material of eventMaterials) {
        try {
          // Check for cached content in database using maybeSingle
          const { data: cached } = await supabase
            .from("document_content")
            .select("summary")
            .eq("material_id", material.id)
            .maybeSingle();

          if (cached?.summary && !cached.summary.startsWith("EXTRACTION_FAILED")) {
            summaries.push(`## ${material.name}\n${cached.summary}`);
          } else {
            // Only call edge function if no valid cache exists
            const response = await supabase.functions.invoke("extract-document", {
              body: { materialId: material.id },
            });

            if (response.data?.summary) {
              summaries.push(`## ${material.name}\n${response.data.summary}`);
            }
          }
        } catch (error) {
          console.error(`Failed to extract ${material.name}:`, error);
        }
      }

      return summaries.join("\n\n---\n\n").slice(0, 80000);
    },
    enabled: !!eventMaterials && eventMaterials.length > 0,
    staleTime: Infinity, // Never refetch during session
    gcTime: 1000 * 60 * 30, // Keep in cache for 30 minutes
    refetchOnWindowFocus: false,
  });

  // Generate initial question from AI
  const generateInitialQuestion = async () => {
    if (!persona || !sessionId) return;
    
    // Wait for document extraction if in progress
    if (isExtractingDocs) return;
    
    setIsLoading(true);
    try {
      const response = await supabase.functions.invoke("practice-session", {
        body: {
          sessionId,
          personaId,
          eventId,
          action: "start",
          personaName: persona.name,
          personaDescription: persona.description,
          personaTraits: persona.traits,
          sampleQuestions: persona.sample_questions,
          documentContext,
        },
      });

      if (response.error) throw new Error(response.error.message);

      const { initialQuestion } = response.data;
      if (initialQuestion) {
        setMessages([{ role: "assistant", content: initialQuestion }]);
        setQuestionCount(1);
        
        // Autoplay TTS for the initial question - voice listening starts on TTS complete
        if (autoPlayVoice || voiceOnlyMode) {
          speak(initialQuestion, detectedGender);
        }
      }
    } catch (error: any) {
      toast({
        title: "Error starting session",
        description: error.message,
        variant: "destructive",
      });
    } finally {
      setIsLoading(false);
    }
  };

  // Create session on mount
  useEffect(() => {
    const createSession = async () => {
      if (!user?.id || !personaId) return;

      const { data, error } = await supabase
        .from("practice_sessions")
        .insert({
          user_id: user.id,
          persona_id: personaId,
          event_id: eventId || null,
          session_type: mode,
          status: "in_progress",
        })
        .select()
        .single();

      if (error) {
        toast({
          title: "Error starting session",
          description: error.message,
          variant: "destructive",
        });
        return;
      }

      setSessionId(data.id);
    };

    createSession();
  }, [user?.id, personaId, eventId, mode]);

  // Start with initial question after session is created, docs are extracted, and gender is detected
  useEffect(() => {
    if (persona && sessionId && messages.length === 0 && !isExtractingDocs && isGenderDetected) {
      generateInitialQuestion();
    }
  }, [persona, sessionId, isExtractingDocs, isGenderDetected]);

  // Scroll to bottom on new messages
  useEffect(() => {
    messagesEndRef.current?.scrollIntoView({ behavior: "smooth" });
  }, [messages]);

  // Auto-submit when input is set in voice-only mode (from silence timeout)
  useEffect(() => {
    if (voiceOnlyMode && isProcessingVoice && input.trim() && !isLoading) {
      // Small delay to ensure state is settled
      const timer = setTimeout(() => {
        sendMessageFromVoice(input.trim());
      }, 100);
      return () => clearTimeout(timer);
    }
  }, [input, isProcessingVoice, voiceOnlyMode, isLoading]);

  // Send message from voice mode (separate from regular sendMessage to avoid circular deps)
  const sendMessageFromVoice = async (userMessage: string) => {
    if (!userMessage.trim() || isLoading) return;

    setInput("");
    setMessages((prev) => [...prev, { role: "user", content: userMessage }]);
    setIsLoading(true);

    try {
      const response = await supabase.functions.invoke("practice-session", {
        body: {
          sessionId,
          personaId,
          eventId,
          userResponse: userMessage,
          questionText: messages[messages.length - 1]?.content,
          personaName: persona?.name,
          personaDescription: persona?.description,
          personaTraits: persona?.traits,
          sampleQuestions: persona?.sample_questions,
          documentContext,
        },
      });

      if (response.error) throw new Error(response.error.message);

      const { feedback, nextQuestion, isComplete } = response.data;

      // Add feedback message with enhanced sub-scores
      setMessages((prev) => [
        ...prev,
        {
          role: "assistant",
          content: feedback.assessment,
          feedback: {
            score: feedback.score,
            assessment: feedback.assessment,
            oneThingToFix: feedback.one_thing_to_fix,
            subScores: {
              directness: feedback.directness_score,
              dataUsage: feedback.data_score,
              conciseness: feedback.conciseness_score,
              confidence: feedback.confidence_score,
            },
          },
        },
      ]);

      // Add next question or end session
      if (isComplete || questionCount >= 5) {
        setShowEndDialog(true);
      } else if (nextQuestion) {
        setTimeout(() => {
          setMessages((prev) => [
            ...prev,
            { role: "assistant", content: nextQuestion },
          ]);
          setQuestionCount((c) => c + 1);
          
          // Autoplay TTS for the next question - voice listening starts on TTS complete
          speak(nextQuestion, detectedGender);
        }, 1500);
      }
    } catch (error: any) {
      toast({
        title: "Error",
        description: error.message,
        variant: "destructive",
      });
    } finally {
      setIsLoading(false);
      setIsProcessingVoice(false);
    }
  };

  const sendMessage = async () => {
    if (!input.trim() || isLoading) return;

    const userMessage = input.trim();
    setInput("");
    setMessages((prev) => [...prev, { role: "user", content: userMessage }]);
    setIsLoading(true);

    try {
      // Call AI edge function for response
      const response = await supabase.functions.invoke("practice-session", {
        body: {
          sessionId,
          personaId,
          eventId,
          userResponse: userMessage,
          questionText: messages[messages.length - 1]?.content,
          personaName: persona?.name,
          personaDescription: persona?.description,
          personaTraits: persona?.traits,
          sampleQuestions: persona?.sample_questions,
          documentContext,
        },
      });

      if (response.error) throw new Error(response.error.message);

      const { feedback, nextQuestion, isComplete } = response.data;

      // Add feedback message with enhanced sub-scores
      setMessages((prev) => [
        ...prev,
        {
          role: "assistant",
          content: feedback.assessment,
          feedback: {
            score: feedback.score,
            assessment: feedback.assessment,
            oneThingToFix: feedback.one_thing_to_fix,
            subScores: {
              directness: feedback.directness_score,
              dataUsage: feedback.data_score,
              conciseness: feedback.conciseness_score,
              confidence: feedback.confidence_score,
            },
          },
        },
      ]);

      // Add next question or end session
      if (isComplete || questionCount >= 5) {
        setShowEndDialog(true);
      } else if (nextQuestion) {
        setTimeout(() => {
          setMessages((prev) => [
            ...prev,
            { role: "assistant", content: nextQuestion },
          ]);
          setQuestionCount((c) => c + 1);
          
          // Autoplay TTS for the next question - voice listening starts on TTS complete
          if ((autoPlayVoice || voiceOnlyMode) && persona) {
            speak(nextQuestion, detectedGender);
          }
        }, 1500);
      }
    } catch (error: any) {
      toast({
        title: "Error",
        description: error.message,
        variant: "destructive",
      });
    } finally {
      setIsLoading(false);
    }
  };

  // Speech recognition ref for proper lifecycle control
  const recognitionRef = useRef<any>(null);

  const toggleRecording = () => {
    if (isRecording) {
      // Stop recording
      if (recognitionRef.current) {
        recognitionRef.current.stop();
        recognitionRef.current = null;
      }
      setIsRecording(false);
    } else {
      // Start recording
      if ("webkitSpeechRecognition" in window || "SpeechRecognition" in window) {
        const SpeechRecognition =
          (window as any).webkitSpeechRecognition || (window as any).SpeechRecognition;
        const recognition = new SpeechRecognition();
        recognition.continuous = true;
        recognition.interimResults = false; // Only capture final results to prevent overwriting

        recognition.onresult = (event: any) => {
          // Get only the latest final result and append it
          const latestResult = event.results[event.results.length - 1];
          if (latestResult.isFinal) {
            const transcript = latestResult[0].transcript.trim();
            if (transcript) {
              setInput((prev) => {
                const separator = prev.trim() ? " " : "";
                return prev + separator + transcript;
              });
            }
          }
        };

        recognition.onerror = (event: any) => {
          console.error("Speech recognition error:", event.error);
          setIsRecording(false);
          recognitionRef.current = null;
          if (event.error !== "aborted") {
            toast({
              title: "Voice input error",
              description: "Could not access microphone",
              variant: "destructive",
            });
          }
        };

        recognition.onend = () => {
          // Only update state if we didn't manually stop
          if (recognitionRef.current) {
            setIsRecording(false);
            recognitionRef.current = null;
          }
        };

        recognitionRef.current = recognition;
        recognition.start();
        setIsRecording(true);
      } else {
        toast({
          title: "Not supported",
          description: "Voice input is not supported in this browser",
          variant: "destructive",
        });
      }
    }
  };

  // Cleanup recognition on unmount
  useEffect(() => {
    return () => {
      if (recognitionRef.current) {
        recognitionRef.current.stop();
        recognitionRef.current = null;
      }
    };
  }, []);

  // Cleanup TTS on unmount - stop any playing/loading audio when leaving the page
  useEffect(() => {
    return () => {
      stop();
    };
  }, [stop]);

  const endSession = async () => {
    if (sessionId) {
      // Fetch all responses to calculate overall score
      const { data: responses } = await supabase
        .from("session_responses")
        .select("score, created_at")
        .eq("session_id", sessionId)
        .not("score", "is", null);

      let overallScore = 0;
      let durationSeconds = 0;

      if (responses && responses.length > 0) {
        // Calculate average score
        const totalScore = responses.reduce((acc, r) => acc + (r.score || 0), 0);
        overallScore = Math.round(totalScore / responses.length);

        // Calculate duration from first response to now
        const firstResponseTime = new Date(responses[0].created_at).getTime();
        const now = Date.now();
        durationSeconds = Math.round((now - firstResponseTime) / 1000);
      }

      await supabase
        .from("practice_sessions")
        .update({
          status: "completed",
          completed_at: new Date().toISOString(),
          overall_score: overallScore,
          duration_seconds: durationSeconds,
        })
        .eq("id", sessionId);
    }
    navigate("/exec/progress");
  };

  const maxQuestions = mode === "quick_drill" ? 5 : 10;
  const progress = (questionCount / maxQuestions) * 100;

  return (
    <div className="flex flex-col h-[calc(100vh-8rem)] md:h-[calc(100vh-4rem)]">
      {/* Header */}
      <div className="flex items-center justify-between p-4 border-b">
        <div className="flex items-center gap-3">
          <Button variant="ghost" size="icon" onClick={() => setShowEndDialog(true)}>
            <ArrowLeft className="h-4 w-4" />
          </Button>
          {persona && (
            <div className="flex items-center gap-2">
              <Avatar className="h-8 w-8">
                <AvatarImage src={persona.avatar_url || undefined} />
                <AvatarFallback>{persona.name[0]}</AvatarFallback>
              </Avatar>
              <div>
                <p className="font-medium text-sm">{persona.name}</p>
                <p className="text-xs text-muted-foreground">
                  {persona.traits.style}
                </p>
              </div>
            </div>
          )}
          {eventId && documentContext && (
            <Badge variant="secondary" className="ml-2">
              <FileText className="h-3 w-3 mr-1" />
              Document-grounded
            </Badge>
          )}
        </div>
        <div className="flex items-center gap-2">
          {/* Voice Only Mode Toggle */}
          <Button
            variant={voiceOnlyMode ? "default" : "outline"}
            size="sm"
            onClick={() => {
              const newMode = !voiceOnlyMode;
              setVoiceOnlyMode(newMode);
              if (newMode) {
                // Enable autoplay when voice-only is enabled
                setAutoPlayVoice(true);
                // Start listening if there are already messages
                if (messages.length > 0 && !isLoading) {
                  startVoiceListening();
                }
              } else {
                // Stop listening when disabled
                stopVoiceListening();
              }
            }}
            className="gap-1"
            title={voiceOnlyMode ? "Voice-only mode enabled" : "Enable voice-only mode"}
          >
            <Headphones className="h-4 w-4" />
            <span className="hidden sm:inline">Voice Only</span>
          </Button>
          
          {/* TTS Toggle */}
          <Button
            variant={autoPlayVoice ? "default" : "outline"}
            size="icon"
            onClick={() => {
              if (isPlaying) stop();
              setAutoPlayVoice(!autoPlayVoice);
            }}
            title={autoPlayVoice ? "Voice enabled" : "Voice disabled"}
          >
            {isTTSLoading ? (
              <Loader2 className="h-4 w-4 animate-spin" />
            ) : autoPlayVoice ? (
              <Volume2 className="h-4 w-4" />
            ) : (
              <VolumeX className="h-4 w-4" />
            )}
          </Button>
          <div className="text-right">
            <p className="text-sm font-medium">
              Question {questionCount} of {maxQuestions}
            </p>
            <Progress value={progress} className="w-24 h-2" />
          </div>
        </div>
      </div>

      {/* Contextual loading states */}
      {isExtractingDocs && (
        <div className="bg-muted/50 p-3 flex items-center justify-center gap-2 text-sm text-muted-foreground">
          <FileText className="h-4 w-4 animate-pulse" />
          <span>Reading investor materials...</span>
        </div>
      )}
      {isLoading && !isExtractingDocs && messages.length === 0 && (
        <div className="bg-muted/50 p-3 flex items-center justify-center gap-2 text-sm text-muted-foreground">
          <Sparkles className="h-4 w-4 animate-pulse" />
          <span>{persona?.name || "Analyst"} is preparing their first question...</span>
        </div>
      )}

      {/* Messages */}
      <div className="flex-1 overflow-y-auto p-4 space-y-4">
        {messages.map((message, index) => (
          <div
            key={index}
            className={`flex ${
              message.role === "user" ? "justify-end" : "justify-start"
            }`}
          >
            <div
              className={`max-w-[80%] rounded-lg p-4 ${
                message.role === "user"
                  ? "bg-primary text-primary-foreground"
                  : "bg-muted"
              }`}
            >
              <p>{message.content}</p>
              {message.feedback && (
                <div className="mt-3 pt-3 border-t border-border/50 space-y-3">
                  {/* Overall score */}
                  <div className="flex items-center justify-between">
                    <span className="text-sm font-medium">Score</span>
                    <Badge
                      variant={
                        message.feedback.score >= 80
                          ? "default"
                          : message.feedback.score >= 60
                          ? "secondary"
                          : "destructive"
                      }
                    >
                      {message.feedback.score}%
                    </Badge>
                  </div>
                  
                  {/* Sub-dimension bars */}
                  {message.feedback.subScores && (
                    <div className="grid grid-cols-2 gap-2 text-xs">
                      <div className="flex items-center gap-2">
                        <span className="w-16 text-muted-foreground">Direct</span>
                        <Progress value={message.feedback.subScores.directness} className="h-2 flex-1" />
                        <span className="w-6 text-right">{message.feedback.subScores.directness}</span>
                      </div>
                      <div className="flex items-center gap-2">
                        <span className="w-16 text-muted-foreground">Data</span>
                        <Progress value={message.feedback.subScores.dataUsage} className="h-2 flex-1" />
                        <span className="w-6 text-right">{message.feedback.subScores.dataUsage}</span>
                      </div>
                      <div className="flex items-center gap-2">
                        <span className="w-16 text-muted-foreground">Concise</span>
                        <Progress value={message.feedback.subScores.conciseness} className="h-2 flex-1" />
                        <span className="w-6 text-right">{message.feedback.subScores.conciseness}</span>
                      </div>
                      <div className="flex items-center gap-2">
                        <span className="w-16 text-muted-foreground">Confident</span>
                        <Progress value={message.feedback.subScores.confidence} className="h-2 flex-1" />
                        <span className="w-6 text-right">{message.feedback.subScores.confidence}</span>
                      </div>
                    </div>
                  )}
                  
                  {/* One Thing To Fix - prominent callout */}
                  {message.feedback.oneThingToFix && (
                    <div className="p-2 bg-amber-500/10 rounded border border-amber-500/20">
                      <p className="text-xs font-medium text-amber-700 dark:text-amber-300 mb-1">
                        💡 Try this next time:
                      </p>
                      <p className="text-sm">
                        {message.feedback.oneThingToFix}
                      </p>
                    </div>
                  )}
                </div>
              )}
            </div>
          </div>
        ))}
        {isLoading && (
          <div className="flex justify-start">
            <div className="bg-muted rounded-lg p-4">
              <Loader2 className="h-5 w-5 animate-spin" />
            </div>
          </div>
        )}
        <div ref={messagesEndRef} />
      </div>

      {/* Input */}
      <div className="p-4 border-t">
        {/* Voice-only mode indicator */}
        {voiceOnlyMode && (
          <div className={`mb-3 p-3 rounded-lg text-center ${
            isVoiceListening 
              ? isWaitingForSilence 
                ? "bg-amber-500/10 border border-amber-500/30" 
                : "bg-destructive/10 border border-destructive/30"
              : isProcessingVoice || isLoading
                ? "bg-primary/10 border border-primary/30"
                : "bg-muted"
          }`}>
            {isVoiceListening ? (
              <div className="flex items-center justify-center gap-2">
                <div className="h-3 w-3 bg-destructive rounded-full animate-pulse" />
                <span className="text-sm font-medium">
                  {isWaitingForSilence 
                    ? "Waiting for you to finish speaking..." 
                    : "Listening... Speak your response"}
                </span>
              </div>
            ) : isProcessingVoice || isLoading ? (
              <div className="flex items-center justify-center gap-2">
                <Loader2 className="h-4 w-4 animate-spin" />
                <span className="text-sm font-medium">Processing your response...</span>
              </div>
            ) : isTTSLoading || isPlaying ? (
              <div className="flex items-center justify-center gap-2">
                <Volume2 className="h-4 w-4 animate-pulse" />
                <span className="text-sm font-medium">Analyst is speaking...</span>
              </div>
            ) : (
              <span className="text-sm text-muted-foreground">
                Voice-only mode active - waiting for question...
              </span>
            )}
            {voiceTranscript && isVoiceListening && (
              <p className="mt-2 text-sm text-muted-foreground italic">
                "{voiceTranscript}"
              </p>
            )}
          </div>
        )}
        
        <div className="flex gap-2">
          <Button
            variant={isRecording || isVoiceListening ? "destructive" : "outline"}
            size="icon"
            onClick={() => {
              if (voiceOnlyMode) {
                if (isVoiceListening) {
                  stopVoiceListening();
                } else {
                  startVoiceListening();
                }
              } else {
                toggleRecording();
              }
            }}
            disabled={isLoading || isProcessingVoice}
          >
            {isRecording || isVoiceListening ? (
              <MicOff className="h-4 w-4" />
            ) : (
              <Mic className="h-4 w-4" />
            )}
          </Button>
          <Textarea
            placeholder={voiceOnlyMode ? "Voice-only mode active - speak your response..." : "Type your response or use voice input..."}
            value={voiceOnlyMode && isVoiceListening ? voiceTranscript : input}
            onChange={(e) => !voiceOnlyMode && setInput(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === "Enter" && !e.shiftKey && !voiceOnlyMode) {
                e.preventDefault();
                sendMessage();
              }
            }}
            className="min-h-[60px] resize-none"
            disabled={voiceOnlyMode}
          />
          <Button onClick={sendMessage} disabled={!input.trim() || isLoading || voiceOnlyMode}>
            <Send className="h-4 w-4" />
          </Button>
        </div>
        {isRecording && !voiceOnlyMode && (
          <p className="text-sm text-destructive mt-2 text-center">
            🔴 Recording... Speak your response
          </p>
        )}
      </div>

      {/* End Session Dialog */}
      <Dialog open={showEndDialog} onOpenChange={setShowEndDialog}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>End Practice Session?</DialogTitle>
            <DialogDescription>
              You've completed {questionCount} questions. Would you like to end
              this session and see your results?
            </DialogDescription>
          </DialogHeader>
          <DialogFooter className="flex-col sm:flex-row gap-2">
            <Button variant="outline" onClick={() => setShowEndDialog(false)}>
              Continue Practicing
            </Button>
            <Button onClick={endSession}>
              <CheckCircle className="mr-2 h-4 w-4" />
              End & View Results
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}
