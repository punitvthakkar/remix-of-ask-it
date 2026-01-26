import { useState } from "react";
import { useParams, useNavigate } from "react-router-dom";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import {
  ArrowLeft,
  Calendar,
  MapPin,
  FileText,
  Play,
  Upload,
  Loader2,
  Trash2,
} from "lucide-react";
import { format } from "date-fns";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Progress } from "@/components/ui/progress";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import {
  Card,
  CardContent,
  CardDescription,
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
import { supabase } from "@/integrations/supabase/client";
import { useToast } from "@/hooks/use-toast";
import { EVENT_TYPE_LABELS, type Event, type EventMaterial } from "@/types/database";

export function EventDetailPage() {
  const { id } = useParams<{ id: string }>();
  const navigate = useNavigate();
  const { toast } = useToast();
  const queryClient = useQueryClient();
  const [isUploading, setIsUploading] = useState(false);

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

      const { data: newMaterial, error: insertError } = await supabase
        .from("event_materials")
        .insert({
          event_id: id,
          name: file.name,
          file_path: filePath,
          file_type: file.type,
          file_size: file.size,
        })
        .select()
        .single();

      if (insertError) throw insertError;

      // Trigger background document extraction (fire-and-forget)
      if (newMaterial) {
        supabase.functions.invoke("extract-document", {
          body: { materialId: newMaterial.id },
        }).catch((err) => console.warn("Background extraction failed:", err));
      }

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
          <TabsTrigger value="sessions" className="flex items-center gap-2">
            <Play className="h-4 w-4" />
            Sessions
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
                <Card key={material.id}>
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
                    <Dialog>
                      <DialogTrigger asChild>
                        <Button variant="ghost" size="icon">
                          <Trash2 className="h-4 w-4" />
                        </Button>
                      </DialogTrigger>
                      <DialogContent>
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

        <TabsContent value="sessions" className="space-y-4">
          <EmptyState
            icon={Play}
            title="No practice sessions yet"
            description="Practice sessions for this event will appear here"
          />
        </TabsContent>
      </Tabs>
    </div>
  );
}
