import { useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/contexts/AuthContext";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import { ScrollArea } from "@/components/ui/scroll-area";
import {
  Collapsible,
  CollapsibleContent,
  CollapsibleTrigger,
} from "@/components/ui/collapsible";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { format } from "date-fns";
import { ChevronDown, ChevronRight, Code, MessageSquare, User, Bot } from "lucide-react";

interface SessionResponse {
  id: string;
  question_text: string;
  response_text: string | null;
  score: number | null;
  system_prompt: string | null;
  user_prompt: string | null;
  ai_feedback: {
    overall_assessment?: string;
    suggestions?: string[];
    key_points_covered?: string[];
  } | null;
  created_at: string;
}

interface Session {
  id: string;
  started_at: string;
  status: string;
  overall_score: number | null;
  initial_prompt: string | null;
  persona_description: string | null;
  persona: {
    id: string;
    name: string;
  } | null;
  event: {
    id: string;
    title: string;
  } | null;
  user: {
    full_name: string | null;
    email: string;
  } | null;
}

export function SessionDebugPage() {
  const { profile } = useAuth();
  const [selectedSession, setSelectedSession] = useState<string | null>(null);
  const [expandedResponses, setExpandedResponses] = useState<Set<string>>(new Set());

  // Fetch all sessions in the org
  const { data: sessions, isLoading: sessionsLoading } = useQuery({
    queryKey: ["debug-sessions", profile?.organization_id],
    queryFn: async () => {
      if (!profile?.organization_id) return [];
      
      // Get all users in org
      const { data: orgUsers } = await supabase
        .from("profiles")
        .select("user_id, full_name, email")
        .eq("organization_id", profile.organization_id);

      if (!orgUsers || orgUsers.length === 0) return [];
      
      const userIds = orgUsers.map(u => u.user_id);
      const userMap = new Map(orgUsers.map(u => [u.user_id, { full_name: u.full_name, email: u.email }]));

      const { data: sessionsData, error } = await supabase
        .from("practice_sessions")
        .select(`
          id,
          started_at,
          status,
          overall_score,
          initial_prompt,
          persona_description,
          user_id,
          persona:personas(id, name),
          event:events(id, title)
        `)
        .in("user_id", userIds)
        .order("started_at", { ascending: false })
        .limit(50);

      if (error) throw error;

      return (sessionsData || []).map(s => ({
        ...s,
        user: userMap.get(s.user_id) || null
      })) as Session[];
    },
    enabled: !!profile?.organization_id,
  });

  // Fetch responses for selected session
  const { data: responses, isLoading: responsesLoading } = useQuery({
    queryKey: ["debug-session-responses", selectedSession],
    queryFn: async () => {
      if (!selectedSession) return [];
      
      const { data, error } = await supabase
        .from("session_responses")
        .select("*")
        .eq("session_id", selectedSession)
        .order("created_at", { ascending: true });

      if (error) throw error;
      return data as SessionResponse[];
    },
    enabled: !!selectedSession,
  });

  const selectedSessionData = sessions?.find(s => s.id === selectedSession);

  const toggleResponse = (id: string) => {
    setExpandedResponses(prev => {
      const next = new Set(prev);
      if (next.has(id)) {
        next.delete(id);
      } else {
        next.add(id);
      }
      return next;
    });
  };

  if (sessionsLoading) {
    return (
      <div className="space-y-4">
        <Skeleton className="h-10 w-full" />
        <Skeleton className="h-96 w-full" />
      </div>
    );
  }

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold">AI Prompt Debug</h1>
        <p className="text-muted-foreground">
          View the exact prompts and questions generated for each practice session
        </p>
      </div>

      {/* Session Selector */}
      <div className="flex gap-4">
        <Select value={selectedSession || ""} onValueChange={setSelectedSession}>
          <SelectTrigger className="w-[400px]">
            <SelectValue placeholder="Select a session to inspect" />
          </SelectTrigger>
          <SelectContent>
            {sessions?.map(session => (
              <SelectItem key={session.id} value={session.id}>
                <div className="flex items-center gap-2">
                  <span className="font-medium">{session.user?.full_name || session.user?.email || "Unknown"}</span>
                  <span className="text-muted-foreground">•</span>
                  <span className="text-muted-foreground">{session.persona?.name || "No persona"}</span>
                  <span className="text-muted-foreground">•</span>
                  <span className="text-muted-foreground text-xs">
                    {format(new Date(session.started_at), "MMM d, h:mm a")}
                  </span>
                </div>
              </SelectItem>
            ))}
          </SelectContent>
        </Select>
      </div>

      {selectedSessionData && (
        <div className="space-y-6">
          {/* Session Overview */}
          <Card>
            <CardHeader>
              <CardTitle className="flex items-center justify-between">
                <span>Session Overview</span>
                <Badge variant={selectedSessionData.status === "completed" ? "default" : "secondary"}>
                  {selectedSessionData.status}
                </Badge>
              </CardTitle>
            </CardHeader>
            <CardContent className="space-y-4">
              <div className="grid grid-cols-2 gap-4 text-sm">
                <div>
                  <span className="text-muted-foreground">Executive:</span>{" "}
                  <span className="font-medium">{selectedSessionData.user?.full_name || selectedSessionData.user?.email}</span>
                </div>
                <div>
                  <span className="text-muted-foreground">Persona:</span>{" "}
                  <span className="font-medium">{selectedSessionData.persona?.name || "None"}</span>
                </div>
                <div>
                  <span className="text-muted-foreground">Event:</span>{" "}
                  <span className="font-medium">{selectedSessionData.event?.title || "None"}</span>
                </div>
                <div>
                  <span className="text-muted-foreground">Score:</span>{" "}
                  <span className="font-medium">{selectedSessionData.overall_score ?? "N/A"}</span>
                </div>
              </div>
            </CardContent>
          </Card>

          {/* Persona Character Description */}
          {selectedSessionData.persona_description && (
            <Card>
              <CardHeader>
                <CardTitle className="flex items-center gap-2">
                  <User className="h-5 w-5" />
                  Persona Character Description
                </CardTitle>
              </CardHeader>
              <CardContent>
                <ScrollArea className="h-[300px]">
                  <pre className="text-sm whitespace-pre-wrap font-mono bg-muted p-4 rounded-lg">
                    {selectedSessionData.persona_description}
                  </pre>
                </ScrollArea>
              </CardContent>
            </Card>
          )}

          {/* Initial Question Prompt */}
          {selectedSessionData.initial_prompt && (
            <Card>
              <CardHeader>
                <CardTitle className="flex items-center gap-2">
                  <Code className="h-5 w-5" />
                  Initial Question Prompt
                </CardTitle>
              </CardHeader>
              <CardContent>
                <ScrollArea className="h-[400px]">
                  <pre className="text-sm whitespace-pre-wrap font-mono bg-muted p-4 rounded-lg">
                    {selectedSessionData.initial_prompt}
                  </pre>
                </ScrollArea>
              </CardContent>
            </Card>
          )}

          {/* Q&A Exchange */}
          <Card>
            <CardHeader>
              <CardTitle className="flex items-center gap-2">
                <MessageSquare className="h-5 w-5" />
                Q&A Exchange ({responses?.length || 0} turns)
              </CardTitle>
            </CardHeader>
            <CardContent>
              {responsesLoading ? (
                <div className="space-y-2">
                  <Skeleton className="h-20 w-full" />
                  <Skeleton className="h-20 w-full" />
                </div>
              ) : responses && responses.length > 0 ? (
                <div className="space-y-4">
                  {responses.map((response, index) => (
                    <Collapsible
                      key={response.id}
                      open={expandedResponses.has(response.id)}
                      onOpenChange={() => toggleResponse(response.id)}
                    >
                      <div className="border rounded-lg">
                        <CollapsibleTrigger asChild>
                          <Button
                            variant="ghost"
                            className="w-full justify-between p-4 h-auto"
                          >
                            <div className="flex items-center gap-3 text-left">
                              <Badge variant="outline">Turn {index + 1}</Badge>
                              <span className="font-medium truncate max-w-[400px]">
                                {response.question_text}
                              </span>
                              {response.score !== null && (
                                <Badge variant={response.score >= 70 ? "default" : "secondary"}>
                                  Score: {response.score}
                                </Badge>
                              )}
                            </div>
                            {expandedResponses.has(response.id) ? (
                              <ChevronDown className="h-4 w-4" />
                            ) : (
                              <ChevronRight className="h-4 w-4" />
                            )}
                          </Button>
                        </CollapsibleTrigger>
                        <CollapsibleContent>
                          <div className="p-4 pt-0 space-y-4">
                            {/* Question */}
                            <div className="space-y-2">
                              <div className="flex items-center gap-2 text-sm font-medium">
                                <Bot className="h-4 w-4" />
                                AI Question
                              </div>
                              <p className="bg-primary/10 p-3 rounded-lg">
                                {response.question_text}
                              </p>
                            </div>

                            {/* Response */}
                            <div className="space-y-2">
                              <div className="flex items-center gap-2 text-sm font-medium">
                                <User className="h-4 w-4" />
                                Executive Response
                              </div>
                              <p className="bg-muted p-3 rounded-lg">
                                {response.response_text || "No response recorded"}
                              </p>
                            </div>

                            {/* Feedback */}
                            {response.ai_feedback && (
                              <div className="space-y-2">
                                <div className="text-sm font-medium">AI Feedback</div>
                                <div className="bg-muted/50 p-3 rounded-lg text-sm space-y-2">
                                  <p>{response.ai_feedback.overall_assessment}</p>
                                  {response.ai_feedback.key_points_covered && response.ai_feedback.key_points_covered.length > 0 && (
                                    <div>
                                      <span className="text-green-600 font-medium">Strengths: </span>
                                      {response.ai_feedback.key_points_covered.join(", ")}
                                    </div>
                                  )}
                                  {response.ai_feedback.suggestions && response.ai_feedback.suggestions.length > 0 && (
                                    <div>
                                      <span className="text-amber-600 font-medium">Improvements: </span>
                                      {response.ai_feedback.suggestions.join(", ")}
                                    </div>
                                  )}
                                </div>
                              </div>
                            )}

                            {/* Prompts */}
                            {(response.system_prompt || response.user_prompt) && (
                              <Collapsible>
                                <CollapsibleTrigger asChild>
                                  <Button variant="outline" size="sm" className="w-full">
                                    <Code className="h-4 w-4 mr-2" />
                                    View Raw Prompts
                                  </Button>
                                </CollapsibleTrigger>
                                <CollapsibleContent className="mt-2 space-y-2">
                                  {response.system_prompt && (
                                    <div>
                                      <div className="text-xs font-medium mb-1">System Prompt:</div>
                                      <ScrollArea className="h-[200px]">
                                        <pre className="text-xs whitespace-pre-wrap font-mono bg-muted p-2 rounded">
                                          {response.system_prompt}
                                        </pre>
                                      </ScrollArea>
                                    </div>
                                  )}
                                  {response.user_prompt && (
                                    <div>
                                      <div className="text-xs font-medium mb-1">User Prompt:</div>
                                      <pre className="text-xs whitespace-pre-wrap font-mono bg-muted p-2 rounded">
                                        {response.user_prompt}
                                      </pre>
                                    </div>
                                  )}
                                </CollapsibleContent>
                              </Collapsible>
                            )}
                          </div>
                        </CollapsibleContent>
                      </div>
                    </Collapsible>
                  ))}
                </div>
              ) : (
                <p className="text-muted-foreground text-center py-8">
                  No Q&A exchanges recorded for this session
                </p>
              )}
            </CardContent>
          </Card>
        </div>
      )}

      {!selectedSession && (
        <Card>
          <CardContent className="py-12 text-center text-muted-foreground">
            Select a session above to view prompt details
          </CardContent>
        </Card>
      )}
    </div>
  );
}
