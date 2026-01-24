import { useQuery } from "@tanstack/react-query";
import { useNavigate } from "react-router-dom";
import {
  TrendingUp,
  Clock,
  Target,
  Calendar,
  ChevronRight,
  Play,
} from "lucide-react";
import { format } from "date-fns";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Progress } from "@/components/ui/progress";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { ProgressRing } from "@/components/shared/ProgressRing";
import { EmptyState } from "@/components/shared/EmptyState";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/contexts/AuthContext";
import { parsePersonaTraits } from "@/lib/personaUtils";
import { TOPIC_LABELS, type PracticeSession, type Persona } from "@/types/database";

interface SessionWithPersona extends PracticeSession {
  persona: Persona | null;
}

export function ProgressPage() {
  const navigate = useNavigate();
  const { user } = useAuth();

  const { data: sessions, isLoading } = useQuery({
    queryKey: ["practice-sessions", user?.id],
    queryFn: async () => {
      if (!user?.id) return [];

      const { data, error } = await supabase
        .from("practice_sessions")
        .select(`
          *,
          persona:personas(*)
        `)
        .eq("user_id", user.id)
        .order("created_at", { ascending: false })
        .limit(20);

      if (error) throw error;
      return data.map((s) => ({
        ...s,
        persona: s.persona
          ? { ...s.persona, traits: parsePersonaTraits(s.persona.traits) }
          : null,
      })) as SessionWithPersona[];
    },
    enabled: !!user?.id,
  });

  const completedSessions = sessions?.filter((s) => s.status === "completed") || [];
  const totalSessions = completedSessions.length;
  const averageScore = totalSessions > 0
    ? Math.round(
        completedSessions.reduce((acc, s) => acc + (s.overall_score || 0), 0) /
          totalSessions
      )
    : 0;
  const totalPracticeTime = completedSessions.reduce(
    (acc, s) => acc + (s.duration_seconds || 0),
    0
  );

  const formatDuration = (seconds: number) => {
    const hours = Math.floor(seconds / 3600);
    const minutes = Math.floor((seconds % 3600) / 60);
    if (hours > 0) return `${hours}h ${minutes}m`;
    return `${minutes}m`;
  };

  // Mock topic progress data
  const topicProgress = [
    { topic: "guidance", score: 85, practiced: 12 },
    { topic: "margins", score: 72, practiced: 8 },
    { topic: "growth", score: 68, practiced: 6 },
    { topic: "capital_allocation", score: 55, practiced: 4 },
    { topic: "esg", score: 45, practiced: 2 },
  ];

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold tracking-tight">My Progress</h1>
        <p className="text-muted-foreground">
          Track your preparation and improvement
        </p>
      </div>

      {/* Stats Overview */}
      <div className="grid gap-4 grid-cols-2 md:grid-cols-4">
        <Card>
          <CardHeader className="pb-2">
            <CardDescription className="flex items-center gap-2">
              <Target className="h-4 w-4" />
              Avg. Score
            </CardDescription>
          </CardHeader>
          <CardContent>
            <div className="flex items-center gap-2">
              <span className="text-3xl font-bold">{averageScore}%</span>
              <TrendingUp className="h-4 w-4 text-green-500" />
            </div>
          </CardContent>
        </Card>

        <Card>
          <CardHeader className="pb-2">
            <CardDescription className="flex items-center gap-2">
              <Play className="h-4 w-4" />
              Sessions
            </CardDescription>
          </CardHeader>
          <CardContent>
            <span className="text-3xl font-bold">{totalSessions}</span>
          </CardContent>
        </Card>

        <Card>
          <CardHeader className="pb-2">
            <CardDescription className="flex items-center gap-2">
              <Clock className="h-4 w-4" />
              Practice Time
            </CardDescription>
          </CardHeader>
          <CardContent>
            <span className="text-3xl font-bold">
              {formatDuration(totalPracticeTime)}
            </span>
          </CardContent>
        </Card>

        <Card>
          <CardHeader className="pb-2">
            <CardDescription className="flex items-center gap-2">
              <Calendar className="h-4 w-4" />
              This Week
            </CardDescription>
          </CardHeader>
          <CardContent>
            <span className="text-3xl font-bold">
              {
                sessions?.filter(
                  (s) =>
                    new Date(s.created_at) >
                    new Date(Date.now() - 7 * 24 * 60 * 60 * 1000)
                ).length || 0
              }
            </span>
          </CardContent>
        </Card>
      </div>

      {/* Topic Progress */}
      <Card>
        <CardHeader>
          <CardTitle>Topic Mastery</CardTitle>
          <CardDescription>
            Your readiness across different question topics
          </CardDescription>
        </CardHeader>
        <CardContent className="space-y-4">
          {topicProgress.map((topic) => (
            <div key={topic.topic} className="space-y-2">
              <div className="flex items-center justify-between">
                <span className="text-sm font-medium">
                  {TOPIC_LABELS[topic.topic as keyof typeof TOPIC_LABELS]}
                </span>
                <div className="flex items-center gap-2">
                  <span className="text-sm text-muted-foreground">
                    {topic.practiced} questions
                  </span>
                  <span className="text-sm font-medium">{topic.score}%</span>
                </div>
              </div>
              <Progress value={topic.score} className="h-2" />
            </div>
          ))}
        </CardContent>
      </Card>

      {/* Recent Sessions */}
      <Card>
        <CardHeader>
          <div className="flex items-center justify-between">
            <div>
              <CardTitle>Recent Sessions</CardTitle>
              <CardDescription>Your practice history</CardDescription>
            </div>
            <Button variant="outline" onClick={() => navigate("/exec/practice")}>
              <Play className="mr-2 h-4 w-4" />
              New Session
            </Button>
          </div>
        </CardHeader>
        <CardContent>
          {isLoading ? (
            <div className="space-y-4">
              {[1, 2, 3].map((i) => (
                <div key={i} className="h-16 rounded-lg bg-muted animate-pulse" />
              ))}
            </div>
          ) : !completedSessions.length ? (
            <EmptyState
              icon={Play}
              title="No sessions yet"
              description="Start practicing to see your progress"
              action={
                <Button onClick={() => navigate("/exec/practice")}>
                  <Play className="mr-2 h-4 w-4" />
                  Start Practice
                </Button>
              }
            />
          ) : (
            <div className="space-y-3">
              {completedSessions.slice(0, 5).map((session) => (
                <div
                  key={session.id}
                  className="flex items-center justify-between p-3 rounded-lg border"
                >
                  <div className="flex items-center gap-3">
                    <ProgressRing
                      value={session.overall_score || 0}
                      size={40}
                      strokeWidth={3}
                      showLabel={false}
                    />
                    <div>
                      <p className="font-medium">
                        {session.session_type === "full"
                          ? "Full Session"
                          : session.session_type === "quick_drill"
                          ? "Quick Drill"
                          : "Q&A Review"}
                      </p>
                      <p className="text-sm text-muted-foreground">
                        {session.persona?.name || "Unknown persona"} •{" "}
                        {format(new Date(session.created_at), "MMM d, h:mm a")}
                      </p>
                    </div>
                  </div>
                  <div className="flex items-center gap-2">
                    <Badge variant="secondary">
                      {session.duration_seconds
                        ? formatDuration(session.duration_seconds)
                        : "—"}
                    </Badge>
                    <ChevronRight className="h-4 w-4 text-muted-foreground" />
                  </div>
                </div>
              ))}
            </div>
          )}
        </CardContent>
      </Card>
    </div>
  );
}
