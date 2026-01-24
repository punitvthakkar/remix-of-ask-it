import { useState, useMemo } from "react";
import { useQuery } from "@tanstack/react-query";
import { useNavigate } from "react-router-dom";
import { FileText, Search, FolderOpen, Calendar, File, FileSpreadsheet, Presentation, X, ExternalLink } from "lucide-react";
import { Input } from "@/components/ui/input";
import { Card, CardContent } from "@/components/ui/card";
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
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { EmptyState } from "@/components/shared/EmptyState";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/contexts/AuthContext";
import { format } from "date-fns";
import { Button } from "@/components/ui/button";

interface EventMaterial {
  id: string;
  name: string;
  file_path: string;
  file_type: string;
  file_size: number | null;
  created_at: string;
  event_id: string;
  event_title: string;
}

export function DocumentsPage() {
  const { profile } = useAuth();
  const navigate = useNavigate();
  const [searchQuery, setSearchQuery] = useState("");
  const [eventFilter, setEventFilter] = useState<string>("all");
  const [typeFilter, setTypeFilter] = useState<string>("all");
  const [selectedPdf, setSelectedPdf] = useState<{ name: string; url: string } | null>(null);

  const { data: materials, isLoading } = useQuery({
    queryKey: ["event-materials-library", profile?.organization_id],
    queryFn: async () => {
      if (!profile?.organization_id) return [];

      const { data, error } = await supabase
        .from("event_materials")
        .select(`
          id,
          name,
          file_path,
          file_type,
          file_size,
          created_at,
          event_id,
          events!inner(id, title, organization_id)
        `)
        .eq("events.organization_id", profile.organization_id)
        .order("created_at", { ascending: false });

      if (error) throw error;

      return (data || []).map((m: any) => ({
        id: m.id,
        name: m.name,
        file_path: m.file_path,
        file_type: m.file_type,
        file_size: m.file_size,
        created_at: m.created_at,
        event_id: m.event_id,
        event_title: m.events?.title || "Unknown Event",
      })) as EventMaterial[];
    },
    enabled: !!profile?.organization_id,
  });

  // Get unique events for filter dropdown
  const uniqueEvents = useMemo(() => {
    if (!materials) return [];
    const eventsMap = new Map<string, string>();
    materials.forEach((m) => eventsMap.set(m.event_id, m.event_title));
    return Array.from(eventsMap.entries()).map(([id, title]) => ({ id, title }));
  }, [materials]);

  // Get unique file types for filter dropdown
  const uniqueTypes = useMemo(() => {
    if (!materials) return [];
    const types = new Set(materials.map((m) => getFileCategory(m.file_type)));
    return Array.from(types);
  }, [materials]);

  // Filter materials
  const filteredMaterials = useMemo(() => {
    if (!materials) return [];
    return materials.filter((m) => {
      const matchesSearch = m.name.toLowerCase().includes(searchQuery.toLowerCase());
      const matchesEvent = eventFilter === "all" || m.event_id === eventFilter;
      const matchesType = typeFilter === "all" || getFileCategory(m.file_type) === typeFilter;
      return matchesSearch && matchesEvent && matchesType;
    });
  }, [materials, searchQuery, eventFilter, typeFilter]);

  const getFileIcon = (fileType: string) => {
    const type = fileType.toLowerCase();
    if (type.includes("pdf")) return <FileText className="h-8 w-8 text-destructive" />;
    if (type.includes("presentation") || type.includes("pptx") || type.includes("ppt")) {
      return <Presentation className="h-8 w-8 text-orange-500" />;
    }
    if (type.includes("spreadsheet") || type.includes("xlsx") || type.includes("xls")) {
      return <FileSpreadsheet className="h-8 w-8 text-green-600" />;
    }
    if (type.includes("document") || type.includes("docx") || type.includes("doc")) {
      return <FileText className="h-8 w-8 text-primary" />;
    }
    return <File className="h-8 w-8 text-muted-foreground" />;
  };

  const formatFileSize = (bytes: number | null) => {
    if (!bytes) return "";
    const kb = bytes / 1024;
    if (kb < 1024) return `${kb.toFixed(1)} KB`;
    return `${(kb / 1024).toFixed(1)} MB`;
  };

  const handleCardClick = async (material: EventMaterial) => {
    const isPdf = material.file_type.toLowerCase().includes("pdf");
    
    if (isPdf) {
      // Get signed URL for PDF viewing
      const { data } = await supabase.storage
        .from("decks")
        .createSignedUrl(material.file_path, 3600); // 1 hour expiry
      
      if (data?.signedUrl) {
        setSelectedPdf({ name: material.name, url: data.signedUrl });
      }
    } else {
      // For non-PDF files, navigate to the event
      navigate(`/ir/events/${material.event_id}`);
    }
  };

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-3xl font-bold tracking-tight">Documents</h1>
        <p className="text-muted-foreground">
          Browse all materials uploaded across your events
        </p>
      </div>

      <div className="flex flex-col sm:flex-row items-start sm:items-center gap-4">
        <div className="relative flex-1 w-full">
          <Search className="absolute left-3 top-2.5 h-4 w-4 text-muted-foreground" />
          <Input
            placeholder="Search documents..."
            className="pl-9"
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
          />
        </div>
        <div className="flex gap-2 w-full sm:w-auto">
          <Select value={eventFilter} onValueChange={setEventFilter}>
            <SelectTrigger className="w-full sm:w-[180px]">
              <SelectValue placeholder="Filter by event" />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="all">All Events</SelectItem>
              {uniqueEvents.map((event) => (
                <SelectItem key={event.id} value={event.id}>
                  {event.title}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
          <Select value={typeFilter} onValueChange={setTypeFilter}>
            <SelectTrigger className="w-full sm:w-[140px]">
              <SelectValue placeholder="File type" />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="all">All Types</SelectItem>
              {uniqueTypes.map((type) => (
                <SelectItem key={type} value={type}>
                  {type}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        </div>
      </div>

      {isLoading ? (
        <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-3">
          {[1, 2, 3].map((i) => (
            <div key={i} className="h-24 rounded-lg bg-muted animate-pulse" />
          ))}
        </div>
      ) : !filteredMaterials?.length ? (
        <EmptyState
          icon={FolderOpen}
          title="No documents found"
          description={
            materials?.length === 0
              ? "Documents are uploaded within specific events. Create an event and upload materials there to see them here."
              : "No documents match your current filters."
          }
          action={
            materials?.length === 0 ? (
              <Button onClick={() => navigate("/ir/events/new")}>
                <Calendar className="mr-2 h-4 w-4" />
                Create Event
              </Button>
            ) : undefined
          }
        />
      ) : (
        <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-3">
          {filteredMaterials.map((material) => (
            <Card
              key={material.id}
              className="hover:shadow-md transition-shadow cursor-pointer"
              onClick={() => handleCardClick(material)}
            >
              <CardContent className="flex items-start gap-4 p-4">
                {getFileIcon(material.file_type)}
                <div className="flex-1 min-w-0">
                  <p className="font-medium truncate" title={material.name}>
                    {material.name}
                  </p>
                  <button
                    onClick={(e) => {
                      e.stopPropagation();
                      navigate(`/ir/events/${material.event_id}`);
                    }}
                    className="text-sm text-primary hover:underline truncate block"
                  >
                    {material.event_title}
                  </button>
                  <div className="flex items-center gap-2 text-xs text-muted-foreground mt-1">
                    <span>{format(new Date(material.created_at), "MMM d, yyyy")}</span>
                    {material.file_size && (
                      <>
                        <span>•</span>
                        <span>{formatFileSize(material.file_size)}</span>
                      </>
                    )}
                  </div>
                </div>
              </CardContent>
            </Card>
          ))}
        </div>
      )}

      {/* PDF Viewer Dialog */}
      <Dialog open={!!selectedPdf} onOpenChange={() => setSelectedPdf(null)}>
        <DialogContent className="max-w-5xl h-[90vh] flex flex-col p-0">
          <DialogHeader className="px-6 py-4 border-b flex-shrink-0">
            <div className="flex items-center justify-between">
              <DialogTitle className="truncate pr-4">{selectedPdf?.name}</DialogTitle>
              <div className="flex items-center gap-2">
                <Button
                  variant="outline"
                  size="sm"
                  onClick={() => window.open(selectedPdf?.url, "_blank")}
                >
                  <ExternalLink className="h-4 w-4 mr-2" />
                  Open in new tab
                </Button>
              </div>
            </div>
          </DialogHeader>
          <div className="flex-1 overflow-hidden">
            {selectedPdf && (
              <iframe
                src={selectedPdf.url}
                className="w-full h-full border-0"
                title={selectedPdf.name}
              />
            )}
          </div>
        </DialogContent>
      </Dialog>
    </div>
  );
}

function getFileCategory(fileType: string): string {
  const type = fileType.toLowerCase();
  if (type.includes("pdf")) return "PDF";
  if (type.includes("presentation") || type.includes("pptx") || type.includes("ppt")) return "Presentation";
  if (type.includes("spreadsheet") || type.includes("xlsx") || type.includes("xls")) return "Spreadsheet";
  if (type.includes("document") || type.includes("docx") || type.includes("doc")) return "Document";
  return "Other";
}
