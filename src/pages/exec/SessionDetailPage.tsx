import { useParams, useNavigate } from "react-router-dom";
import { useQuery } from "@tanstack/react-query";
import { format } from "date-fns";
import { ArrowLeft, Clock, MessageSquare, Target } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { ProgressRing } from "@/components/shared/ProgressRing";
import { Skeleton } from "@/components/ui/skeleton";
import { supabase } from "@/integrations/supabase/client";
import { parsePersonaTraits } from "@/lib/personaUtils";
import { TOPIC_LABELS, type TopicCategory } from "@/types/database";

interface SessionResponse {
  id: string;
  question_text: string;
  response_text: string | null;
  score: number | null;
  topic: string | null;
  ai_feedback: {
    overall_assessment?: string;
    one_thing_to_fix?: string;
    directness?: number;
    data_usage?: number;
    conciseness?: number;
    confidence?: number;
    suggestions?: string[];
    key_points_covered?: string[];
  } | null;
  created_at: string;
}

export function SessionDetailPage() {
  const { sessionId } = useParams<{ sessionId: string }>();
  const navigate = useNavigate();

  const { data: session, isLoading: sessionLoading } = useQuery({
    queryKey: ["session-detail", sessionId],
    queryFn: async () => {
      if (!sessionId) return null;

      const { data, error } = await supabase
        .from("practice_sessions")
        .select(`
          *,
          persona:personas(*)
        `)
        .eq("id", sessionId)
        .single();

      if (error) throw error;
      return {
        ...data,
        persona: data.persona
          ? { ...data.persona, traits: parsePersonaTraits(data.persona.traits) }
          : null,
      };
    },
    enabled: !!sessionId,
  });

  const { data: responses, isLoading: responsesLoading } = useQuery({
    queryKey: ["session-responses", sessionId],
    queryFn: async () => {
      if (!sessionId) return [];

      const { data, error } = await supabase
        .from("session_responses")
        .select("*")
        .eq("session_id", sessionId)
        .order("created_at", { ascending: true });

      if (error) throw error;
      return data as SessionResponse[];
    },
    enabled: !!sessionId,
  });

  const isLoading = sessionLoading || responsesLoading;

  const formatDuration = (seconds: number) => {
    const hours = Math.floor(seconds / 3600);
    const minutes = Math.floor((seconds % 3600) / 60);
    if (hours > 0) return `${hours}h ${minutes}m`;
    return `${minutes}m`;
  };

  if (isLoading) {
    return (
      <div className="space-y-6">
        <div className="flex items-center gap-4">
          <Skeleton className="h-10 w-10" />
          <Skeleton className="h-8 w-64" />
        </div>
        <Skeleton className="h-32" />
        <Skeleton className="h-96" />
      </div>
    );
  }

  if (!session) {
    return (
      <div className="text-center py-12">
        <p className="text-muted-foreground">Session not found</p>
        <Button variant="outline" onClick={() => navigate("/exec/progress")} className="mt-4">
          Back to Progress
        </Button>
      </div>
    );
  }

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex items-center gap-4">
        <Button variant="ghost" size="icon" onClick={() => navigate("/exec/progress")}>
          <ArrowLeft className="h-4 w-4" />
        </Button>
        <div className="flex items-center gap-3">
          {session.persona && (
            <Avatar className="h-10 w-10">
              <AvatarImage src={session.persona.avatar_url || undefined} />
              <AvatarFallback>{session.persona.name[0]}</AvatarFallback>
            </Avatar>
          )}
          <div>
            <h1 className="text-xl font-bold">
              Practice Session with {session.persona?.name || "Unknown"}
            </h1>
            <p className="text-sm text-muted-foreground">
              {format(new Date(session.created_at), "MMMM d, yyyy 'at' h:mm a")}
            </p>
          </div>
        </div>
      </div>

      {/* Summary Card */}
      <Card>
        <CardHeader>
          <CardTitle>Session Summary</CardTitle>
        </CardHeader>
        <CardContent>
          <div className="flex items-center gap-8">
            <div className="flex flex-col items-center">
              <ProgressRing value={session.overall_score || 0} size="lg" />
              <p className="text-sm text-muted-foreground mt-2">Overall Score</p>
            </div>
            <div className="flex-1 grid grid-cols-2 md:grid-cols-3 gap-4">
              <div className="flex items-center gap-2">
                <Clock className="h-4 w-4 text-muted-foreground" />
                <div>
                  <p className="text-lg font-semibold">
                    {session.duration_seconds
                      ? formatDuration(session.duration_seconds)
                      : "—"}
                  </p>
                  <p className="text-xs text-muted-foreground">Duration</p>
                </div>
              </div>
              <div className="flex items-center gap-2">
                <MessageSquare className="h-4 w-4 text-muted-foreground" />
                <div>
                  <p className="text-lg font-semibold">{responses?.length || 0}</p>
                  <p className="text-xs text-muted-foreground">Questions</p>
                </div>
              </div>
              <div className="flex items-center gap-2">
                <Target className="h-4 w-4 text-muted-foreground" />
                <div>
                  <p className="text-lg font-semibold capitalize">
                    {session.session_type?.replace("_", " ") || "Full"}
                  </p>
                  <p className="text-xs text-muted-foreground">Session Type</p>
                </div>
              </div>
            </div>
          </div>
        </CardContent>
      </Card>

      {/* Q&A Transcript */}
      <Card>
        <CardHeader>
          <CardTitle>Q&A Transcript</CardTitle>
          <CardDescription>
            Review each question and your responses
          </CardDescription>
        </CardHeader>
        <CardContent className="space-y-6">
          {responses && responses.length > 0 ? (
            responses.map((response, index) => (
              <div key={response.id} className="space-y-3 pb-6 border-b last:border-0">
                {/* Question */}
                <div className="flex items-start gap-3">
                  <div className="flex h-6 w-6 shrink-0 items-center justify-center rounded-full bg-primary text-primary-foreground text-xs font-medium">
                    {index + 1}
                  </div>
                  <div className="flex-1">
                    <div className="flex items-center gap-2 mb-1">
                      <p className="font-medium text-sm">
                        {session.persona?.name || "Analyst"}
                      </p>
                      {response.topic && (
                        <Badge variant="secondary" className="text-xs">
                          {TOPIC_LABELS[response.topic as TopicCategory] || response.topic}
                        </Badge>
                      )}
                    </div>
                    <p className="text-sm bg-muted p-3 rounded-lg">
                      {response.question_text}
                    </p>
                  </div>
                </div>

                {/* Response */}
                {response.response_text && (
                  <div className="flex items-start gap-3 ml-9">
                    <div className="flex-1">
                      <p className="font-medium text-sm mb-1">Your Response</p>
                      <p className="text-sm bg-primary/10 p-3 rounded-lg">
                        {response.response_text}
                      </p>
                    </div>
                  </div>
                )}

                {/* Feedback - Enhanced */}
                {response.score !== null && (
                  <div className="ml-9 p-4 rounded-lg border bg-card space-y-3">
                    <div className="flex items-center justify-between">
                      <p className="text-sm font-medium">Feedback</p>
                      <Badge
                        variant={
                          response.score >= 80
                            ? "default"
                            : response.score >= 60
                            ? "secondary"
                            : "destructive"
                        }
                      >
                        Score: {response.score}%
                      </Badge>
                    </div>
                    
                    {/* Sub-dimension breakdown */}
                    {response.ai_feedback?.directness !== undefined && (
                      <div className="grid grid-cols-4 gap-2 text-xs">
                        <div className="text-center p-2 bg-muted/50 rounded">
                          <div className="font-semibold text-base">{response.ai_feedback.directness}</div>
                          <div className="text-muted-foreground">Direct</div>
                        </div>
                        <div className="text-center p-2 bg-muted/50 rounded">
                          <div className="font-semibold text-base">{response.ai_feedback.data_usage}</div>
                          <div className="text-muted-foreground">Data</div>
                        </div>
                        <div className="text-center p-2 bg-muted/50 rounded">
                          <div className="font-semibold text-base">{response.ai_feedback.conciseness}</div>
                          <div className="text-muted-foreground">Concise</div>
                        </div>
                        <div className="text-center p-2 bg-muted/50 rounded">
                          <div className="font-semibold text-base">{response.ai_feedback.confidence}</div>
                          <div className="text-muted-foreground">Confident</div>
                        </div>
                      </div>
                    )}
                    
                    {response.ai_feedback?.overall_assessment && (
                      <p className="text-sm text-muted-foreground">
                        {response.ai_feedback.overall_assessment}
                      </p>
                    )}
                    
                    {/* Strengths - NOW DISPLAYED */}
                    {response.ai_feedback?.key_points_covered && response.ai_feedback.key_points_covered.length > 0 && (
                      <div>
                        <p className="text-xs font-medium text-green-600 dark:text-green-400 mb-1">✓ What worked:</p>
                        <ul className="text-xs text-muted-foreground list-disc list-inside">
                          {response.ai_feedback.key_points_covered.map((s, i) => (
                            <li key={i}>{s}</li>
                          ))}
                        </ul>
                      </div>
                    )}
                    
                    {/* One Thing To Fix - Prominent */}
                    {response.ai_feedback?.one_thing_to_fix && (
                      <div className="p-2 bg-amber-500/10 rounded border border-amber-500/20 text-sm">
                        <span className="font-medium">💡 Try this: </span>
                        {response.ai_feedback.one_thing_to_fix}
                      </div>
                    )}
                    
                    {/* Additional suggestions */}
                    {response.ai_feedback?.suggestions && response.ai_feedback.suggestions.length > 0 && (
                      <div>
                        <p className="text-xs font-medium text-muted-foreground mb-1">Other improvements:</p>
                        <ul className="text-xs text-muted-foreground list-disc list-inside">
                          {response.ai_feedback.suggestions.map((s, i) => (
                            <li key={i}>{s}</li>
                          ))}
                        </ul>
                      </div>
                    )}
                  </div>
                )}
              </div>
            ))
          ) : (
            <div className="text-center py-8 text-muted-foreground">
              <MessageSquare className="mx-auto h-12 w-12 mb-4 opacity-50" />
              <p>No responses recorded for this session</p>
            </div>
          )}
        </CardContent>
      </Card>
    </div>
  );
}
