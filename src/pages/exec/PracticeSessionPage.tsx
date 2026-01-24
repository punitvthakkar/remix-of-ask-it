import { useState, useEffect, useRef } from "react";
import { useNavigate, useSearchParams } from "react-router-dom";
import { useQuery } from "@tanstack/react-query";
import {
  Mic,
  MicOff,
  Send,
  ArrowLeft,
  Loader2,
  CheckCircle,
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
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/contexts/AuthContext";
import { parsePersonaTraits } from "@/lib/personaUtils";
import type { Persona, Question } from "@/types/database";

interface Message {
  role: "assistant" | "user";
  content: string;
  feedback?: {
    score: number;
    assessment: string;
  };
}

export function PracticeSessionPage() {
  const navigate = useNavigate();
  const [searchParams] = useSearchParams();
  const { user, profile } = useAuth();
  const { toast } = useToast();

  const personaId = searchParams.get("persona");
  const mode = searchParams.get("mode") || "full";

  const [messages, setMessages] = useState<Message[]>([]);
  const [input, setInput] = useState("");
  const [isRecording, setIsRecording] = useState(false);
  const [isLoading, setIsLoading] = useState(false);
  const [sessionId, setSessionId] = useState<string | null>(null);
  const [questionCount, setQuestionCount] = useState(0);
  const [showEndDialog, setShowEndDialog] = useState(false);
  const messagesEndRef = useRef<HTMLDivElement>(null);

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
      } as Persona;
    },
    enabled: !!personaId,
  });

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
  });

  // Generate initial question from AI if no database questions exist
  const generateInitialQuestion = async () => {
    if (!persona || !sessionId) return;
    
    setIsLoading(true);
    try {
      const response = await supabase.functions.invoke("practice-session", {
        body: {
          sessionId,
          personaId,
          action: "start",
          personaTraits: persona.traits,
        },
      });

      if (response.error) throw new Error(response.error.message);

      const { initialQuestion } = response.data;
      if (initialQuestion) {
        setMessages([{ role: "assistant", content: initialQuestion }]);
        setQuestionCount(1);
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
  }, [user?.id, personaId, mode]);

  // Start with initial question
  useEffect(() => {
    if (persona && messages.length === 0 && sessionId) {
      if (questions?.length) {
        // Use database questions if available
        const initialQuestion = questions[0];
        setMessages([
          {
            role: "assistant",
            content: initialQuestion.question_text,
          },
        ]);
        setQuestionCount(1);
      } else {
        // Generate AI question if no database questions
        generateInitialQuestion();
      }
    }
  }, [persona, questions, sessionId]);

  // Scroll to bottom on new messages
  useEffect(() => {
    messagesEndRef.current?.scrollIntoView({ behavior: "smooth" });
  }, [messages]);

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
          userResponse: userMessage,
          questionText: messages[messages.length - 1]?.content,
          personaTraits: persona?.traits,
        },
      });

      if (response.error) throw new Error(response.error.message);

      const { feedback, nextQuestion, isComplete } = response.data;

      // Add feedback message
      setMessages((prev) => [
        ...prev,
        {
          role: "assistant",
          content: feedback.assessment,
          feedback: {
            score: feedback.score,
            assessment: feedback.assessment,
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

  const toggleRecording = () => {
    if (isRecording) {
      setIsRecording(false);
    } else {
      setIsRecording(true);
      if ("webkitSpeechRecognition" in window || "SpeechRecognition" in window) {
        const SpeechRecognition =
          (window as any).webkitSpeechRecognition || (window as any).SpeechRecognition;
        const recognition = new SpeechRecognition();
        recognition.continuous = true;
        recognition.interimResults = true;

        recognition.onresult = (event: any) => {
          const transcript = Array.from(event.results)
            .map((result: any) => result[0])
            .map((result) => result.transcript)
            .join("");
          setInput(transcript);
        };

        recognition.onerror = () => {
          setIsRecording(false);
          toast({
            title: "Voice input error",
            description: "Could not access microphone",
            variant: "destructive",
          });
        };

        recognition.onend = () => {
          setIsRecording(false);
        };

        recognition.start();
      } else {
        toast({
          title: "Not supported",
          description: "Voice input is not supported in this browser",
          variant: "destructive",
        });
        setIsRecording(false);
      }
    }
  };

  const endSession = async () => {
    if (sessionId) {
      await supabase
        .from("practice_sessions")
        .update({
          status: "completed",
          completed_at: new Date().toISOString(),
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
        </div>
        <div className="flex items-center gap-4">
          <div className="text-right">
            <p className="text-sm font-medium">
              Question {questionCount} of {maxQuestions}
            </p>
            <Progress value={progress} className="w-24 h-2" />
          </div>
        </div>
      </div>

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
                <div className="mt-2 pt-2 border-t border-border/50">
                  <Badge
                    variant={
                      message.feedback.score >= 80
                        ? "default"
                        : message.feedback.score >= 60
                        ? "secondary"
                        : "destructive"
                    }
                  >
                    Score: {message.feedback.score}%
                  </Badge>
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
        <div className="flex gap-2">
          <Button
            variant={isRecording ? "destructive" : "outline"}
            size="icon"
            onClick={toggleRecording}
          >
            {isRecording ? (
              <MicOff className="h-4 w-4" />
            ) : (
              <Mic className="h-4 w-4" />
            )}
          </Button>
          <Textarea
            placeholder="Type your response or use voice input..."
            value={input}
            onChange={(e) => setInput(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === "Enter" && !e.shiftKey) {
                e.preventDefault();
                sendMessage();
              }
            }}
            className="min-h-[60px] resize-none"
          />
          <Button onClick={sendMessage} disabled={!input.trim() || isLoading}>
            <Send className="h-4 w-4" />
          </Button>
        </div>
        {isRecording && (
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
