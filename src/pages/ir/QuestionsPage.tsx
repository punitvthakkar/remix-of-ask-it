import { useState } from "react";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { Plus, Search, Filter, Pencil, Trash2 } from "lucide-react";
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
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from "@/components/ui/alert-dialog";
import { QuestionCard } from "@/components/shared/QuestionCard";
import { QuestionFormDialog } from "@/components/questions/QuestionFormDialog";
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
  const [editingQuestion, setEditingQuestion] = useState<Question | null>(null);
  const [deletingQuestion, setDeletingQuestion] = useState<Question | null>(null);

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
    mutationFn: async (data: {
      question_text: string;
      topic: TopicCategory;
      priority: PriorityLevel;
      source: string;
    }) => {
      if (!profile?.organization_id || !user?.id) {
        throw new Error("Missing organization or user");
      }

      const { error } = await supabase.from("questions").insert({
        question_text: data.question_text,
        topic: data.topic,
        priority: data.priority,
        source: data.source || null,
        organization_id: profile.organization_id,
        created_by: user.id,
      });

      if (error) throw error;
    },
    onSuccess: () => {
      toast({ title: "Question created" });
      queryClient.invalidateQueries({ queryKey: ["questions"] });
      setIsCreateOpen(false);
    },
    onError: (error: any) => {
      toast({
        title: "Error",
        description: error.message,
        variant: "destructive",
      });
    },
  });

  const updateQuestion = useMutation({
    mutationFn: async (data: {
      id: string;
      question_text: string;
      topic: TopicCategory;
      priority: PriorityLevel;
      source: string;
    }) => {
      const { error } = await supabase
        .from("questions")
        .update({
          question_text: data.question_text,
          topic: data.topic,
          priority: data.priority,
          source: data.source || null,
        })
        .eq("id", data.id);

      if (error) throw error;
    },
    onSuccess: () => {
      toast({ title: "Question updated" });
      queryClient.invalidateQueries({ queryKey: ["questions"] });
      setEditingQuestion(null);
    },
    onError: (error: any) => {
      toast({
        title: "Error",
        description: error.message,
        variant: "destructive",
      });
    },
  });

  const deleteQuestion = useMutation({
    mutationFn: async (id: string) => {
      // Soft delete by setting is_active to false
      const { error } = await supabase
        .from("questions")
        .update({ is_active: false })
        .eq("id", id);

      if (error) throw error;
    },
    onSuccess: () => {
      toast({ title: "Question deleted" });
      queryClient.invalidateQueries({ queryKey: ["questions"] });
      setDeletingQuestion(null);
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
        <Button onClick={() => setIsCreateOpen(true)}>
          <Plus className="mr-2 h-4 w-4" />
          Add Question
        </Button>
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
            <QuestionCard
              key={question.id}
              question={question}
              actions={
                <div className="flex gap-1">
                  <Button
                    variant="ghost"
                    size="icon"
                    className="h-8 w-8"
                    onClick={(e) => {
                      e.stopPropagation();
                      setEditingQuestion(question);
                    }}
                  >
                    <Pencil className="h-4 w-4" />
                  </Button>
                  <Button
                    variant="ghost"
                    size="icon"
                    className="h-8 w-8 text-destructive hover:text-destructive"
                    onClick={(e) => {
                      e.stopPropagation();
                      setDeletingQuestion(question);
                    }}
                  >
                    <Trash2 className="h-4 w-4" />
                  </Button>
                </div>
              }
            />
          ))}
        </div>
      )}

      {/* Create Dialog */}
      <QuestionFormDialog
        open={isCreateOpen}
        onOpenChange={setIsCreateOpen}
        onSubmit={(data) => createQuestion.mutate(data)}
        isLoading={createQuestion.isPending}
        mode="create"
      />

      {/* Edit Dialog */}
      <QuestionFormDialog
        open={!!editingQuestion}
        onOpenChange={(open) => !open && setEditingQuestion(null)}
        onSubmit={(data) =>
          editingQuestion &&
          updateQuestion.mutate({ id: editingQuestion.id, ...data })
        }
        isLoading={updateQuestion.isPending}
        question={editingQuestion}
        mode="edit"
      />

      {/* Delete Confirmation */}
      <AlertDialog
        open={!!deletingQuestion}
        onOpenChange={(open) => !open && setDeletingQuestion(null)}
      >
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Delete Question</AlertDialogTitle>
            <AlertDialogDescription>
              Are you sure you want to delete this question? This action cannot
              be undone.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>Cancel</AlertDialogCancel>
            <AlertDialogAction
              className="bg-destructive text-destructive-foreground hover:bg-destructive/90"
              onClick={() =>
                deletingQuestion && deleteQuestion.mutate(deletingQuestion.id)
              }
            >
              Delete
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </div>
  );
}
