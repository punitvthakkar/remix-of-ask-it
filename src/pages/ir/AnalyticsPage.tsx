import { useNavigate } from "react-router-dom";
import { useQuery } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/contexts/AuthContext";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Skeleton } from "@/components/ui/skeleton";
import { Button } from "@/components/ui/button";
import {
  BarChart,
  Bar,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  ResponsiveContainer,
  PieChart,
  Pie,
  Cell,
  LineChart,
  Line,
} from "recharts";
import { Code } from "lucide-react";
import { TOPIC_LABELS, TopicCategory } from "@/types/database";

const CHART_COLORS = [
  "hsl(var(--chart-1))",
  "hsl(var(--chart-2))",
  "hsl(var(--chart-3))",
  "hsl(var(--chart-4))",
  "hsl(var(--chart-5))",
];

export function AnalyticsPage() {
  const navigate = useNavigate();
  const { profile } = useAuth();
  const orgId = profile?.organization_id;

  // Fetch practice sessions for the organization
  const { data: sessionsData, isLoading: sessionsLoading } = useQuery({
    queryKey: ["analytics-sessions", orgId],
    queryFn: async () => {
      if (!orgId) return { sessions: [], responses: [] };

      // First get user IDs from profiles in this org
      const { data: profilesData, error: profilesError } = await supabase
        .from("profiles")
        .select("user_id")
        .eq("organization_id", orgId);

      if (profilesError) throw profilesError;
      
      const userIds = profilesData?.map(p => p.user_id) || [];
      if (userIds.length === 0) return { sessions: [], responses: [] };

      // Get completed sessions for these users
      const { data: sessions, error: sessionsError } = await supabase
        .from("practice_sessions")
        .select("*")
        .in("user_id", userIds)
        .eq("status", "completed");

      if (sessionsError) throw sessionsError;
      
      const orgSessions = sessions || [];

      // Get session responses for these sessions
      const sessionIds = orgSessions.map((s) => s.id);
      let responses: any[] = [];
      if (sessionIds.length > 0) {
        const { data: respData, error: respError } = await supabase
          .from("session_responses")
          .select("*")
          .in("session_id", sessionIds);

        if (!respError) responses = respData || [];
      }

      return { sessions: orgSessions, responses };
    },
    enabled: !!orgId,
  });

  // Fetch questions for topic distribution
  const { data: questions, isLoading: questionsLoading } = useQuery({
    queryKey: ["analytics-questions", orgId],
    queryFn: async () => {
      if (!orgId) return [];
      const { data, error } = await supabase
        .from("questions")
        .select("topic")
        .eq("organization_id", orgId)
        .eq("is_active", true);

      if (error) throw error;
      return data || [];
    },
    enabled: !!orgId,
  });

  // Fetch upcoming events for readiness
  const { data: events, isLoading: eventsLoading } = useQuery({
    queryKey: ["analytics-events", orgId],
    queryFn: async () => {
      if (!orgId) return [];
      const { data, error } = await supabase
        .from("events")
        .select("id, title, prep_status, event_date")
        .eq("organization_id", orgId)
        .eq("status", "upcoming")
        .order("event_date", { ascending: true })
        .limit(5);

      if (error) throw error;
      return data || [];
    },
    enabled: !!orgId,
  });

  const isLoading = sessionsLoading || questionsLoading || eventsLoading;

  // Calculate stats
  const sessions = sessionsData?.sessions || [];
  const responses = sessionsData?.responses || [];

  const totalSessions = sessions.length;
  const avgScore =
    totalSessions > 0
      ? Math.round(
          sessions.reduce((acc, s) => acc + (s.overall_score || 0), 0) /
            totalSessions
        )
      : 0;
  const totalQuestionsPracticed = responses.length;
  const upcomingEventsCount = events?.length || 0;
  const avgReadiness =
    upcomingEventsCount > 0
      ? Math.round(
          (events?.reduce((acc, e) => acc + (e.prep_status || 0), 0) || 0) /
            upcomingEventsCount
        )
      : 0;

  // Topic distribution from questions
  const topicCounts: Record<string, number> = {};
  questions?.forEach((q) => {
    topicCounts[q.topic] = (topicCounts[q.topic] || 0) + 1;
  });

  const topicData = Object.entries(topicCounts)
    .map(([topic, count], index) => ({
      name: TOPIC_LABELS[topic as TopicCategory] || topic,
      count,
      color: CHART_COLORS[index % CHART_COLORS.length],
    }))
    .sort((a, b) => b.count - a.count)
    .slice(0, 5);

  // Event readiness data - ensure minimum bar visibility
  const readinessData =
    events?.map((e) => ({
      event: e.title.length > 20 ? e.title.slice(0, 20) + "..." : e.title,
      readiness: e.prep_status || 0,
      // Add a small background value for visual context
      background: 100,
    })) || [];

  // Weekly session data (last 4 weeks)
  const now = new Date();
  const weeklyData = [];
  for (let i = 3; i >= 0; i--) {
    const weekStart = new Date(now);
    weekStart.setDate(now.getDate() - (i + 1) * 7);
    const weekEnd = new Date(now);
    weekEnd.setDate(now.getDate() - i * 7);

    const weekSessions = sessions.filter((s) => {
      const date = new Date(s.created_at);
      return date >= weekStart && date < weekEnd;
    });

    const weekAvgScore =
      weekSessions.length > 0
        ? Math.round(
            weekSessions.reduce((acc, s) => acc + (s.overall_score || 0), 0) /
              weekSessions.length
          )
        : 0;

    weeklyData.push({
      date: `Week ${4 - i}`,
      sessions: weekSessions.length,
      avgScore: weekAvgScore,
    });
  }

  if (isLoading) {
    return (
      <div className="space-y-6">
        <div>
          <h1 className="text-3xl font-bold tracking-tight">Analytics</h1>
          <p className="text-muted-foreground">
            Track preparation progress and performance metrics
          </p>
        </div>
        <div className="grid gap-4 md:grid-cols-4">
          {[1, 2, 3, 4].map((i) => (
            <Skeleton key={i} className="h-28" />
          ))}
        </div>
        <Skeleton className="h-96" />
      </div>
    );
  }

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-3xl font-bold tracking-tight">Analytics</h1>
          <p className="text-muted-foreground">
            Track preparation progress and performance metrics
          </p>
        </div>
        <Button variant="outline" onClick={() => navigate("/ir/analytics/debug")}>
          <Code className="h-4 w-4 mr-2" />
          AI Prompt Debug
        </Button>
      </div>

      <div className="grid gap-4 md:grid-cols-4">
        <Card>
          <CardHeader className="pb-2">
            <CardDescription>Total Sessions</CardDescription>
            <CardTitle className="text-3xl">{totalSessions}</CardTitle>
          </CardHeader>
          <CardContent>
            <p className="text-xs text-muted-foreground">
              Completed practice sessions
            </p>
          </CardContent>
        </Card>
        <Card>
          <CardHeader className="pb-2">
            <CardDescription>Avg. Score</CardDescription>
            <CardTitle className="text-3xl">{avgScore}%</CardTitle>
          </CardHeader>
          <CardContent>
            <p className="text-xs text-muted-foreground">
              Across all sessions
            </p>
          </CardContent>
        </Card>
        <Card>
          <CardHeader className="pb-2">
            <CardDescription>Questions Practiced</CardDescription>
            <CardTitle className="text-3xl">{totalQuestionsPracticed}</CardTitle>
          </CardHeader>
          <CardContent>
            <p className="text-xs text-muted-foreground">
              Total responses recorded
            </p>
          </CardContent>
        </Card>
        <Card>
          <CardHeader className="pb-2">
            <CardDescription>Avg. Readiness</CardDescription>
            <CardTitle className="text-3xl">{avgReadiness}%</CardTitle>
          </CardHeader>
          <CardContent>
            <p className="text-xs text-muted-foreground">
              {upcomingEventsCount} upcoming event{upcomingEventsCount !== 1 ? "s" : ""}
            </p>
          </CardContent>
        </Card>
      </div>

      <Tabs defaultValue="overview" className="space-y-4">
        <TabsList>
          <TabsTrigger value="overview">Overview</TabsTrigger>
          <TabsTrigger value="topics">Topic Coverage</TabsTrigger>
          <TabsTrigger value="performance">Performance Trends</TabsTrigger>
        </TabsList>

        <TabsContent value="overview" className="space-y-4">
          <div className="grid gap-4 md:grid-cols-2">
            <Card>
              <CardHeader>
                <CardTitle>Event Readiness</CardTitle>
                <CardDescription>
                  Preparation status for upcoming events
                </CardDescription>
              </CardHeader>
              <CardContent>
                {readinessData.length > 0 ? (
                  <div className="space-y-4">
                    {readinessData.map((item, index) => (
                      <div key={index} className="space-y-2">
                        <div className="flex justify-between text-sm">
                          <span className="font-medium truncate max-w-[200px]">{item.event}</span>
                          <span className="text-muted-foreground font-semibold">{item.readiness}%</span>
                        </div>
                        <div className="h-3 bg-muted rounded-full overflow-hidden">
                          <div
                            className="h-full rounded-full transition-all duration-500"
                            style={{
                              width: `${Math.max(item.readiness, 2)}%`,
                              backgroundColor: item.readiness >= 75 
                                ? 'hsl(var(--chart-2))' 
                                : item.readiness >= 50 
                                  ? 'hsl(var(--chart-4))' 
                                  : item.readiness >= 25 
                                    ? 'hsl(var(--chart-3))' 
                                    : 'hsl(var(--chart-1))',
                            }}
                          />
                        </div>
                      </div>
                    ))}
                  </div>
                ) : (
                  <div className="flex items-center justify-center h-[200px] text-muted-foreground">
                    No upcoming events
                  </div>
                )}
              </CardContent>
            </Card>

            <Card>
              <CardHeader>
                <CardTitle>Topic Distribution</CardTitle>
                <CardDescription>Questions by topic category</CardDescription>
              </CardHeader>
              <CardContent>
                {topicData.length > 0 ? (
                  <>
                    <ResponsiveContainer width="100%" height={250}>
                      <PieChart>
                        <Pie
                          data={topicData}
                          cx="50%"
                          cy="50%"
                          innerRadius={60}
                          outerRadius={80}
                          paddingAngle={5}
                          dataKey="count"
                        >
                          {topicData.map((entry, index) => (
                            <Cell key={`cell-${index}`} fill={entry.color} />
                          ))}
                        </Pie>
                        <Tooltip />
                      </PieChart>
                    </ResponsiveContainer>
                    <div className="flex flex-wrap justify-center gap-4 mt-4">
                      {topicData.map((topic) => (
                        <div
                          key={topic.name}
                          className="flex items-center gap-2"
                        >
                          <div
                            className="w-3 h-3 rounded-full"
                            style={{ backgroundColor: topic.color }}
                          />
                          <span className="text-sm">{topic.name}</span>
                        </div>
                      ))}
                    </div>
                  </>
                ) : (
                  <div className="flex items-center justify-center h-[250px] text-muted-foreground">
                    No questions in library
                  </div>
                )}
              </CardContent>
            </Card>
          </div>
        </TabsContent>

        <TabsContent value="topics" className="space-y-4">
          <Card>
            <CardHeader>
              <CardTitle>Questions by Topic</CardTitle>
              <CardDescription>
                Number of questions in each topic category
              </CardDescription>
            </CardHeader>
            <CardContent>
              {topicData.length > 0 ? (
                <ResponsiveContainer width="100%" height={300}>
                  <BarChart data={topicData}>
                    <CartesianGrid
                      strokeDasharray="3 3"
                      className="stroke-muted"
                    />
                    <XAxis dataKey="name" />
                    <YAxis />
                    <Tooltip />
                    <Bar dataKey="count" fill="hsl(var(--primary))" radius={4} />
                  </BarChart>
                </ResponsiveContainer>
              ) : (
                <div className="flex items-center justify-center h-[300px] text-muted-foreground">
                  Add questions to see topic distribution
                </div>
              )}
            </CardContent>
          </Card>
        </TabsContent>

        <TabsContent value="performance" className="space-y-4">
          <Card>
            <CardHeader>
              <CardTitle>Performance Over Time</CardTitle>
              <CardDescription>
                Weekly practice sessions and average scores
              </CardDescription>
            </CardHeader>
            <CardContent>
              {sessions.length > 0 ? (
                <ResponsiveContainer width="100%" height={300}>
                  <LineChart data={weeklyData}>
                    <CartesianGrid
                      strokeDasharray="3 3"
                      className="stroke-muted"
                    />
                    <XAxis dataKey="date" />
                    <YAxis yAxisId="left" />
                    <YAxis yAxisId="right" orientation="right" />
                    <Tooltip />
                    <Line
                      yAxisId="left"
                      type="monotone"
                      dataKey="sessions"
                      stroke="hsl(var(--primary))"
                      strokeWidth={2}
                      name="Sessions"
                    />
                    <Line
                      yAxisId="right"
                      type="monotone"
                      dataKey="avgScore"
                      stroke="hsl(var(--chart-2))"
                      strokeWidth={2}
                      name="Avg Score"
                    />
                  </LineChart>
                </ResponsiveContainer>
              ) : (
                <div className="flex items-center justify-center h-[300px] text-muted-foreground">
                  Complete practice sessions to see trends
                </div>
              )}
            </CardContent>
          </Card>
        </TabsContent>
      </Tabs>
    </div>
  );
}
