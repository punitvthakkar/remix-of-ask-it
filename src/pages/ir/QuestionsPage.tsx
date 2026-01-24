import { useState } from "react";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { Plus, Search, Filter, Loader2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from "@/components/ui/dialog";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { QuestionCard } from "@/components/shared/QuestionCard";
import { EmptyState } from "@/components/shared/EmptyState";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/contexts/AuthContext";
import { useToast } from "@/hooks/use-toast";
import {
  TOPIC_LABELS,
  type Question,
  type TopicCategory,
  type PriorityLevel,
} from "@/types/database";

export function QuestionsPage() {
  const { profile, user } = useAuth();
  const { toast } = useToast();
  const queryClient = useQueryClient();
  const [searchQuery, setSearchQuery] = useState("");
  const [topicFilter, setTopicFilter] = useState<TopicCategory | "all">("all");
  const [isCreateOpen, setIsCreateOpen] = useState(false);
  const [newQuestion, setNewQuestion] = useState({
    question_text: "",
    topic: "other" as TopicCategory,
    priority: "medium" as PriorityLevel,
    source: "",
  });

  const { data: questions, isLoading } = useQuery({
    queryKey: ["questions", profile?.organization_id],
    queryFn: async () => {
      if (!profile?.organization_id) return [];
      const { data, error } = await supabase
        .from("questions")
        .select(`
          *,
          talking_points:question_talking_points(*)
        `)
        .eq("organization_id", profile.organization_id)
        .eq("is_active", true)
        .order("created_at", { ascending: false });

      if (error) throw error;
      return data as Question[];
    },
    enabled: !!profile?.organization_id,
  });

  const createQuestion = useMutation({
    mutationFn: async () => {
      if (!profile?.organization_id || !user?.id) {
        throw new Error("Missing organization or user");
      }

      const { error } = await supabase.from("questions").insert({
        question_text: newQuestion.question_text,
        topic: newQuestion.topic,
        priority: newQuestion.priority,
        source: newQuestion.source || null,
        organization_id: profile.organization_id,
        created_by: user.id,
      });

      if (error) throw error;
    },
    onSuccess: () => {
      toast({ title: "Question created" });
      queryClient.invalidateQueries({ queryKey: ["questions"] });
      setIsCreateOpen(false);
      setNewQuestion({
        question_text: "",
        topic: "other",
        priority: "medium",
        source: "",
      });
    },
    onError: (error: any) => {
      toast({
        title: "Error",
        description: error.message,
        variant: "destructive",
      });
    },
  });

  const filteredQuestions = questions?.filter((q) => {
    const matchesTopic = topicFilter === "all" || q.topic === topicFilter;
    const matchesSearch = q.question_text
      .toLowerCase()
      .includes(searchQuery.toLowerCase());
    return matchesTopic && matchesSearch;
  });

  return (
    <div className="space-y-6">
      <div className="flex items-center gap-4">
        <div className="relative flex-1">
          <Search className="absolute left-3 top-2.5 h-4 w-4 text-muted-foreground" />
          <Input
            placeholder="Search questions..."
            className="pl-9"
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
          />
        </div>
        <Select
          value={topicFilter}
          onValueChange={(v) => setTopicFilter(v as TopicCategory | "all")}
        >
          <SelectTrigger className="w-[180px]">
            <Filter className="mr-2 h-4 w-4" />
            <SelectValue placeholder="Filter by topic" />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value="all">All Topics</SelectItem>
            {Object.entries(TOPIC_LABELS).map(([value, label]) => (
              <SelectItem key={value} value={value}>
                {label}
              </SelectItem>
            ))}
          </SelectContent>
        </Select>
        <Dialog open={isCreateOpen} onOpenChange={setIsCreateOpen}>
          <DialogTrigger asChild>
            <Button>
              <Plus className="mr-2 h-4 w-4" />
              Add Question
            </Button>
          </DialogTrigger>
          <DialogContent className="max-w-lg">
            <DialogHeader>
              <DialogTitle>Add New Question</DialogTitle>
              <DialogDescription>
                Add a question to your Q&A bank
              </DialogDescription>
            </DialogHeader>
            <div className="space-y-4">
              <div className="space-y-2">
                <Label htmlFor="question">Question *</Label>
                <Textarea
                  id="question"
                  placeholder="What is your outlook for next quarter?"
                  rows={3}
                  value={newQuestion.question_text}
                  onChange={(e) =>
                    setNewQuestion({ ...newQuestion, question_text: e.target.value })
                  }
                />
              </div>
              <div className="grid gap-4 grid-cols-2">
                <div className="space-y-2">
                  <Label htmlFor="topic">Topic</Label>
                  <Select
                    value={newQuestion.topic}
                    onValueChange={(v) =>
                      setNewQuestion({ ...newQuestion, topic: v as TopicCategory })
                    }
                  >
                    <SelectTrigger>
                      <SelectValue />
                    </SelectTrigger>
                    <SelectContent>
                      {Object.entries(TOPIC_LABELS).map(([value, label]) => (
                        <SelectItem key={value} value={value}>
                          {label}
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                </div>
                <div className="space-y-2">
                  <Label htmlFor="priority">Priority</Label>
                  <Select
                    value={newQuestion.priority}
                    onValueChange={(v) =>
                      setNewQuestion({ ...newQuestion, priority: v as PriorityLevel })
                    }
                  >
                    <SelectTrigger>
                      <SelectValue />
                    </SelectTrigger>
                    <SelectContent>
                      <SelectItem value="low">Low</SelectItem>
                      <SelectItem value="medium">Medium</SelectItem>
                      <SelectItem value="high">High</SelectItem>
                      <SelectItem value="critical">Critical</SelectItem>
                    </SelectContent>
                  </Select>
                </div>
              </div>
              <div className="space-y-2">
                <Label htmlFor="source">Source (optional)</Label>
                <Input
                  id="source"
                  placeholder="e.g., Previous earnings call, Analyst report"
                  value={newQuestion.source}
                  onChange={(e) =>
                    setNewQuestion({ ...newQuestion, source: e.target.value })
                  }
                />
              </div>
            </div>
            <DialogFooter>
              <Button variant="outline" onClick={() => setIsCreateOpen(false)}>
                Cancel
              </Button>
              <Button
                onClick={() => createQuestion.mutate()}
                disabled={!newQuestion.question_text || createQuestion.isPending}
              >
                {createQuestion.isPending && (
                  <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                )}
                Create Question
              </Button>
            </DialogFooter>
          </DialogContent>
        </Dialog>
      </div>

      {isLoading ? (
        <div className="space-y-4">
          {[1, 2, 3].map((i) => (
            <div key={i} className="h-32 rounded-lg bg-muted animate-pulse" />
          ))}
        </div>
      ) : !filteredQuestions?.length ? (
        <EmptyState
          icon={Search}
          title="No questions found"
          description={
            searchQuery || topicFilter !== "all"
              ? "Try adjusting your filters"
              : "Add your first question to build your Q&A bank"
          }
        />
      ) : (
        <div className="space-y-4">
          {filteredQuestions.map((question) => (
            <QuestionCard key={question.id} question={question} />
          ))}
        </div>
      )}
    </div>
  );
}
