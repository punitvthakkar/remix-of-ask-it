import { useState } from "react";
import { useParams, useNavigate } from "react-router-dom";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import {
  ArrowLeft,
  Calendar,
  MapPin,
  FileText,
  HelpCircle,
  Users,
  Play,
  Upload,
  Plus,
  Loader2,
  Trash2,
  Eye,
} from "lucide-react";
import { format } from "date-fns";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Progress } from "@/components/ui/progress";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import {
  Card,
  CardContent,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from "@/components/ui/dialog";
import { EmptyState } from "@/components/shared/EmptyState";
import { QuestionCard } from "@/components/shared/QuestionCard";
import { DocumentViewer } from "@/components/shared/DocumentViewer";
import { supabase } from "@/integrations/supabase/client";
import { useToast } from "@/hooks/use-toast";
import { EVENT_TYPE_LABELS, type Event, type EventMaterial, type EventQuestion } from "@/types/database";

export function EventDetailPage() {
  const { id } = useParams<{ id: string }>();
  const navigate = useNavigate();
  const { toast } = useToast();
  const queryClient = useQueryClient();
  const [isUploading, setIsUploading] = useState(false);
  const [selectedDocument, setSelectedDocument] = useState<EventMaterial | null>(null);

  const { data: event, isLoading } = useQuery({
    queryKey: ["event", id],
    queryFn: async () => {
      const { data, error } = await supabase
        .from("events")
        .select("*")
        .eq("id", id)
        .single();
      
      if (error) throw error;
      return data as Event;
    },
    enabled: !!id,
  });

  const { data: materials } = useQuery({
    queryKey: ["event-materials", id],
    queryFn: async () => {
      const { data, error } = await supabase
        .from("event_materials")
        .select("*")
        .eq("event_id", id)
        .order("created_at", { ascending: false });
      
      if (error) throw error;
      return data as EventMaterial[];
    },
    enabled: !!id,
  });

  const { data: eventQuestions } = useQuery({
    queryKey: ["event-questions", id],
    queryFn: async () => {
      const { data, error } = await supabase
        .from("event_questions")
        .select(`
          *,
          question:questions(
            *,
            talking_points:question_talking_points(*)
          )
        `)
        .eq("event_id", id);
      
      if (error) throw error;
      return data as EventQuestion[];
    },
    enabled: !!id,
  });

  const handleFileUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file || !id) return;

    setIsUploading(true);
    try {
      const fileExt = file.name.split(".").pop();
      const filePath = `${id}/${Date.now()}.${fileExt}`;

      const { error: uploadError } = await supabase.storage
        .from("decks")
        .upload(filePath, file);

      if (uploadError) throw uploadError;

      const { error: insertError } = await supabase
        .from("event_materials")
        .insert({
          event_id: id,
          name: file.name,
          file_path: filePath,
          file_type: file.type,
          file_size: file.size,
        });

      if (insertError) throw insertError;

      toast({ title: "File uploaded successfully" });
      queryClient.invalidateQueries({ queryKey: ["event-materials", id] });
    } catch (error: any) {
      toast({
        title: "Upload failed",
        description: error.message,
        variant: "destructive",
      });
    } finally {
      setIsUploading(false);
    }
  };

  const deleteMaterial = useMutation({
    mutationFn: async (materialId: string) => {
      const material = materials?.find((m) => m.id === materialId);
      if (material) {
        await supabase.storage.from("decks").remove([material.file_path]);
      }
      const { error } = await supabase
        .from("event_materials")
        .delete()
        .eq("id", materialId);
      if (error) throw error;
    },
    onSuccess: () => {
      toast({ title: "Material deleted" });
      queryClient.invalidateQueries({ queryKey: ["event-materials", id] });
    },
  });

  if (isLoading) {
    return (
      <div className="flex items-center justify-center h-64">
        <Loader2 className="h-8 w-8 animate-spin text-muted-foreground" />
      </div>
    );
  }

  if (!event) {
    return (
      <EmptyState
        icon={Calendar}
        title="Event not found"
        description="This event doesn't exist or you don't have access."
        action={
          <Button onClick={() => navigate("/ir/events")}>
            Back to Events
          </Button>
        }
      />
    );
  }

  return (
    <div className="space-y-6">
      <div className="flex items-center gap-4">
        <Button variant="ghost" size="icon" onClick={() => navigate("/ir/events")}>
          <ArrowLeft className="h-4 w-4" />
        </Button>
        <div className="flex-1">
          <div className="flex items-center gap-2">
            <h1 className="text-3xl font-bold tracking-tight">{event.title}</h1>
            <Badge variant={event.status === "upcoming" ? "default" : "secondary"}>
              {event.status}
            </Badge>
          </div>
          <div className="flex items-center gap-4 text-muted-foreground mt-1">
            <span className="flex items-center gap-1">
              <Calendar className="h-4 w-4" />
              {format(new Date(event.event_date), "PPP 'at' p")}
            </span>
            {event.location && (
              <span className="flex items-center gap-1">
                <MapPin className="h-4 w-4" />
                {event.location}
              </span>
            )}
            <Badge variant="outline">
              {EVENT_TYPE_LABELS[event.event_type]}
            </Badge>
          </div>
        </div>
      </div>

      <Card>
        <CardHeader className="pb-2">
          <CardTitle className="text-sm font-medium">Preparation Status</CardTitle>
        </CardHeader>
        <CardContent>
          <div className="flex items-center gap-4">
            <Progress value={event.prep_status} className="flex-1" />
            <span className="text-sm font-medium">{event.prep_status}%</span>
          </div>
        </CardContent>
      </Card>

      <Tabs defaultValue="materials" className="space-y-4">
        <TabsList>
          <TabsTrigger value="materials" className="flex items-center gap-2">
            <FileText className="h-4 w-4" />
            Materials ({materials?.length || 0})
          </TabsTrigger>
          <TabsTrigger value="questions" className="flex items-center gap-2">
            <HelpCircle className="h-4 w-4" />
            Q&A ({eventQuestions?.length || 0})
          </TabsTrigger>
          <TabsTrigger value="sessions" className="flex items-center gap-2">
            <Play className="h-4 w-4" />
            Sessions
          </TabsTrigger>
          <TabsTrigger value="team" className="flex items-center gap-2">
            <Users className="h-4 w-4" />
            Team
          </TabsTrigger>
        </TabsList>

        <TabsContent value="materials" className="space-y-4">
          <div className="flex justify-between items-center">
            <p className="text-sm text-muted-foreground">
              Upload presentation decks and supporting documents
            </p>
            <div>
              <input
                type="file"
                id="file-upload"
                className="hidden"
                accept=".pdf,.pptx,.ppt,.doc,.docx"
                onChange={handleFileUpload}
              />
              <Button asChild disabled={isUploading}>
                <label htmlFor="file-upload" className="cursor-pointer">
                  {isUploading ? (
                    <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                  ) : (
                    <Upload className="mr-2 h-4 w-4" />
                  )}
                  Upload File
                </label>
              </Button>
            </div>
          </div>

          {materials?.length ? (
            <div className="space-y-2">
              {materials.map((material) => (
                <Card 
                  key={material.id}
                  className="cursor-pointer hover:shadow-md transition-shadow"
                  onClick={() => setSelectedDocument(material)}
                >
                  <CardContent className="flex items-center justify-between p-4">
                    <div className="flex items-center gap-3">
                      <FileText className="h-8 w-8 text-muted-foreground" />
                      <div>
                        <p className="font-medium">{material.name}</p>
                        <p className="text-sm text-muted-foreground">
                          {material.file_size
                            ? `${(material.file_size / 1024 / 1024).toFixed(2)} MB`
                            : "Unknown size"}{" "}
                          • v{material.version}
                        </p>
                      </div>
                    </div>
                    <div className="flex items-center gap-2">
                      <Button 
                        variant="outline" 
                        size="icon"
                        onClick={(e) => {
                          e.stopPropagation();
                          setSelectedDocument(material);
                        }}
                      >
                        <Eye className="h-4 w-4" />
                      </Button>
                      <Dialog>
                        <DialogTrigger asChild>
                          <Button 
                            variant="ghost" 
                            size="icon"
                            onClick={(e) => e.stopPropagation()}
                          >
                            <Trash2 className="h-4 w-4" />
                          </Button>
                        </DialogTrigger>
                        <DialogContent onClick={(e) => e.stopPropagation()}>
                          <DialogHeader>
                            <DialogTitle>Delete material?</DialogTitle>
                            <DialogDescription>
                              This will permanently delete "{material.name}".
                            </DialogDescription>
                          </DialogHeader>
                          <DialogFooter>
                            <Button
                              variant="destructive"
                              onClick={() => deleteMaterial.mutate(material.id)}
                            >
                              Delete
                            </Button>
                          </DialogFooter>
                        </DialogContent>
                      </Dialog>
                    </div>
                  </CardContent>
                </Card>
              ))}
            </div>
          ) : (
            <EmptyState
              icon={FileText}
              title="No materials uploaded"
              description="Upload your presentation deck to get started"
            />
          )}
        </TabsContent>

        <TabsContent value="questions" className="space-y-4">
          <div className="flex justify-between items-center">
            <p className="text-sm text-muted-foreground">
              Questions assigned to this event
            </p>
            <Button onClick={() => navigate(`/ir/library/questions?event=${id}`)}>
              <Plus className="mr-2 h-4 w-4" />
              Add Questions
            </Button>
          </div>

          {eventQuestions?.length ? (
            <div className="space-y-4">
              {eventQuestions.map((eq) =>
                eq.question ? (
                  <QuestionCard key={eq.id} question={eq.question} />
                ) : null
              )}
            </div>
          ) : (
            <EmptyState
              icon={HelpCircle}
              title="No questions assigned"
              description="Add questions from your library to prepare for this event"
            />
          )}
        </TabsContent>

        <TabsContent value="sessions" className="space-y-4">
          <EmptyState
            icon={Play}
            title="No practice sessions yet"
            description="Practice sessions for this event will appear here"
          />
        </TabsContent>

        <TabsContent value="team" className="space-y-4">
          <EmptyState
            icon={Users}
            title="No team members assigned"
            description="Assign team members to collaborate on this event"
          />
        </TabsContent>
      </Tabs>

      <DocumentViewer
        open={!!selectedDocument}
        onOpenChange={(open) => !open && setSelectedDocument(null)}
        document={selectedDocument}
        bucket="decks"
      />
    </div>
  );
}
