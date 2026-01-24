import { useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { useNavigate } from "react-router-dom";
import {
  FileText,
  Calendar,
  Search,
  Download,
  Eye,
} from "lucide-react";
import { format } from "date-fns";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Badge } from "@/components/ui/badge";
import { Card, CardContent } from "@/components/ui/card";
import {
  Accordion,
  AccordionContent,
  AccordionItem,
  AccordionTrigger,
} from "@/components/ui/accordion";
import { EmptyState } from "@/components/shared/EmptyState";
import { DocumentViewer } from "@/components/shared/DocumentViewer";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/contexts/AuthContext";
import { EVENT_TYPE_LABELS, type Event, type EventMaterial } from "@/types/database";

interface EventWithMaterials extends Event {
  materials: EventMaterial[];
}

export function MaterialsPage() {
  const { profile } = useAuth();
  const [searchQuery, setSearchQuery] = useState("");
  const [selectedDocument, setSelectedDocument] = useState<EventMaterial | null>(null);

  const { data: events, isLoading } = useQuery({
    queryKey: ["events-with-materials", profile?.organization_id],
    queryFn: async () => {
      if (!profile?.organization_id) return [];

      const { data: eventsData, error: eventsError } = await supabase
        .from("events")
        .select("*")
        .eq("organization_id", profile.organization_id)
        .eq("status", "upcoming")
        .order("event_date", { ascending: true });

      if (eventsError) throw eventsError;

      const eventIds = eventsData.map((e) => e.id);
      
      // Handle empty eventIds - in() with empty array causes issues
      if (eventIds.length === 0) {
        return eventsData.map((event) => ({
          ...event,
          materials: [],
        })) as EventWithMaterials[];
      }
      
      const { data: materials, error: materialsError } = await supabase
        .from("event_materials")
        .select("*")
        .in("event_id", eventIds);

      if (materialsError) throw materialsError;

      return eventsData.map((event) => ({
        ...event,
        materials: (materials || []).filter((m) => m.event_id === event.id),
      })) as EventWithMaterials[];
    },
    enabled: !!profile?.organization_id,
  });

  const filteredEvents = events?.filter(
    (event) =>
      event.title.toLowerCase().includes(searchQuery.toLowerCase()) ||
      (event.materials?.some((m) =>
        m.name.toLowerCase().includes(searchQuery.toLowerCase())
      ) ?? false)
  );

  const downloadMaterial = async (material: EventMaterial) => {
    const { data, error } = await supabase.storage
      .from("decks")
      .download(material.file_path);

    if (error) {
      console.error("Download error:", error);
      return;
    }

    const url = URL.createObjectURL(data);
    const a = document.createElement("a");
    a.href = url;
    a.download = material.name;
    a.click();
    URL.revokeObjectURL(url);
  };

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold tracking-tight">Briefing Materials</h1>
        <p className="text-muted-foreground">
          Review presentation decks and supporting documents
        </p>
      </div>

      <div className="relative">
        <Search className="absolute left-3 top-2.5 h-4 w-4 text-muted-foreground" />
        <Input
          placeholder="Search events or materials..."
          className="pl-9"
          value={searchQuery}
          onChange={(e) => setSearchQuery(e.target.value)}
        />
      </div>

      {isLoading ? (
        <div className="space-y-4">
          {[1, 2, 3].map((i) => (
            <div key={i} className="h-24 rounded-lg bg-muted animate-pulse" />
          ))}
        </div>
      ) : !filteredEvents?.length ? (
        <EmptyState
          icon={FileText}
          title="No materials available"
          description="Materials for upcoming events will appear here"
        />
      ) : (
        <Accordion type="single" collapsible className="space-y-4">
          {filteredEvents.map((event) => (
            <AccordionItem
              key={event.id}
              value={event.id}
              className="border rounded-lg px-4"
            >
              <AccordionTrigger className="hover:no-underline">
                <div className="flex items-center gap-4 text-left">
                  <Calendar className="h-5 w-5 text-muted-foreground shrink-0" />
                  <div>
                    <p className="font-medium">{event.title}</p>
                    <div className="flex items-center gap-2 text-sm text-muted-foreground">
                      <span>{format(new Date(event.event_date), "PPP")}</span>
                      <Badge variant="outline">
                        {EVENT_TYPE_LABELS[event.event_type]}
                      </Badge>
                      <Badge variant="secondary">
                        {event.materials.length} file
                        {event.materials.length !== 1 ? "s" : ""}
                      </Badge>
                    </div>
                  </div>
                </div>
              </AccordionTrigger>
              <AccordionContent>
                {event.materials.length > 0 ? (
                  <div className="space-y-2 py-2">
                    {event.materials.map((material) => (
                      <Card 
                        key={material.id} 
                        className="cursor-pointer hover:shadow-md transition-shadow"
                        onClick={() => setSelectedDocument(material)}
                      >
                        <CardContent className="flex items-center justify-between p-4">
                          <div className="flex items-center gap-3">
                            <FileText className="h-6 w-6 text-muted-foreground" />
                            <div>
                              <p className="font-medium">{material.name}</p>
                              <p className="text-sm text-muted-foreground">
                                v{material.version} •{" "}
                                {material.file_size
                                  ? `${(material.file_size / 1024 / 1024).toFixed(1)} MB`
                                  : "Unknown size"}
                              </p>
                            </div>
                          </div>
                          <div className="flex gap-2">
                            <Button
                              variant="outline"
                              size="sm"
                              onClick={(e) => {
                                e.stopPropagation();
                                setSelectedDocument(material);
                              }}
                            >
                              <Eye className="h-4 w-4" />
                            </Button>
                            <Button
                              variant="outline"
                              size="sm"
                              onClick={(e) => {
                                e.stopPropagation();
                                downloadMaterial(material);
                              }}
                            >
                              <Download className="h-4 w-4" />
                            </Button>
                          </div>
                        </CardContent>
                      </Card>
                    ))}
                  </div>
                ) : (
                  <p className="text-sm text-muted-foreground py-4 text-center">
                    No materials uploaded for this event yet
                  </p>
                )}
              </AccordionContent>
            </AccordionItem>
          ))}
        </Accordion>
      )}

      <DocumentViewer
        open={!!selectedDocument}
        onOpenChange={(open) => !open && setSelectedDocument(null)}
        document={selectedDocument}
        bucket="decks"
      />
    </div>
  );
}
