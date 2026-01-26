import { useState, useEffect } from "react";
import { useNavigate, useSearchParams } from "react-router-dom";
import { useQuery } from "@tanstack/react-query";
import { Play, Zap, BookOpen, ArrowLeft, Users, Calendar, FileText, CheckCircle2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Badge } from "@/components/ui/badge";
import { PersonaCard } from "@/components/shared/PersonaCard";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/contexts/AuthContext";
import { parsePersonaTraits } from "@/lib/personaUtils";
import type { Persona, SessionType, Event } from "@/types/database";
import { format } from "date-fns";

export function PracticeModePage() {
  const navigate = useNavigate();
  const [searchParams] = useSearchParams();
  const { profile } = useAuth();
  const [selectedMode, setSelectedMode] = useState<SessionType | null>(null);
  const [selectedPersona, setSelectedPersona] = useState<string | null>(null);
  const [selectedEvent, setSelectedEvent] = useState<string | null>(null);
  
  // Check if event was pre-selected from ExecHome
  const preSelectedEventId = searchParams.get("event");

  const { data: personas } = useQuery({
    queryKey: ["personas", profile?.organization_id],
    queryFn: async () => {
      const { data, error } = await supabase
        .from("personas")
        .select("*")
        .or(`organization_id.eq.${profile?.organization_id},is_preset.eq.true`)
        .eq("is_active", true);

      if (error) throw error;
      return data.map((p) => ({
        ...p,
        traits: parsePersonaTraits(p.traits),
      })) as Persona[];
    },
    enabled: !!profile?.organization_id,
  });

  // Fetch events with materials attached
  const { data: events } = useQuery({
    queryKey: ["events-with-materials", profile?.organization_id],
    queryFn: async () => {
      // Get events
      const { data: eventsData, error: eventsError } = await supabase
        .from("events")
        .select("*")
        .eq("organization_id", profile?.organization_id)
        .in("status", ["upcoming", "in_progress"])
        .order("event_date", { ascending: true });

      if (eventsError) throw eventsError;

      // Get material counts for each event
      const eventsWithMaterials = await Promise.all(
        (eventsData || []).map(async (event) => {
          const { count } = await supabase
            .from("event_materials")
            .select("*", { count: "exact", head: true })
            .eq("event_id", event.id);
          
          return {
            ...event,
            materialCount: count || 0,
          };
        })
      );

      // Only return events that have materials
      return eventsWithMaterials.filter(e => e.materialCount > 0) as (Event & { materialCount: number })[];
    },
    enabled: !!profile?.organization_id,
  });

  // Auto-select event if passed from ExecHome
  useEffect(() => {
    if (preSelectedEventId && events) {
      const eventExists = events.some(e => e.id === preSelectedEventId);
      if (eventExists) {
        setSelectedEvent(preSelectedEventId);
      }
    }
  }, [preSelectedEventId, events]);

  // Pre-warm document extraction when event is selected
  useEffect(() => {
    if (!selectedEvent) return;

    const prewarmExtraction = async () => {
      const { data: materials } = await supabase
        .from("event_materials")
        .select("id")
        .eq("event_id", selectedEvent);

      if (!materials || materials.length === 0) return;

      for (const m of materials) {
        // Check if already cached
        const { data: cached } = await supabase
          .from("document_content")
          .select("id")
          .eq("material_id", m.id)
          .maybeSingle();

        if (!cached) {
          // Add small delay between calls to avoid rate limits
          await new Promise((r) => setTimeout(r, 300));
          // Fire and forget
          supabase.functions.invoke("extract-document", {
            body: { materialId: m.id },
          }).catch(() => {});
        }
      }
    };

    prewarmExtraction();
  }, [selectedEvent]);

  const startSession = () => {
    if (!selectedMode || !selectedPersona) return;
    const params = new URLSearchParams({
      mode: selectedMode,
      persona: selectedPersona,
    });
    if (selectedEvent) {
      params.set("event", selectedEvent);
    }
    navigate(`/exec/practice/session?${params.toString()}`);
  };

  const modes = [
    {
      type: "full" as SessionType,
      title: "Full Session",
      description: "Complete practice session with all question types",
      icon: Play,
      duration: "15-30 min",
    },
    {
      type: "quick_drill" as SessionType,
      title: "Quick Drill",
      description: "Rapid-fire questions on specific topics",
      icon: Zap,
      duration: "5-10 min",
    },
    {
      type: "review" as SessionType,
      title: "Q&A Review",
      description: "Review and practice specific questions",
      icon: BookOpen,
      duration: "10-15 min",
    },
  ];

  const selectedEventData = events?.find(e => e.id === selectedEvent);

  return (
    <div className="space-y-6">
      <div className="flex items-center gap-4">
        <Button variant="ghost" size="icon" onClick={() => navigate("/exec")}>
          <ArrowLeft className="h-4 w-4" />
        </Button>
        <div>
          <h1 className="text-2xl font-bold tracking-tight">Practice Mode</h1>
          <p className="text-muted-foreground">
            Choose how you want to practice
          </p>
        </div>
      </div>

      {/* Step 1: Select Mode */}
      <div className="space-y-4">
        <h2 className="text-lg font-semibold">1. Select Practice Mode</h2>
        <div className="grid gap-4 md:grid-cols-3">
          {modes.map((mode) => (
            <Card
              key={mode.type}
              className={`cursor-pointer transition-all ${
                selectedMode === mode.type
                  ? "ring-2 ring-primary"
                  : "hover:shadow-md"
              }`}
              onClick={() => setSelectedMode(mode.type)}
            >
              <CardHeader>
                <div className="flex items-center justify-between">
                  <mode.icon className="h-8 w-8 text-primary" />
                  <span className="text-sm text-muted-foreground">
                    {mode.duration}
                  </span>
                </div>
                <CardTitle className="text-lg">{mode.title}</CardTitle>
                <CardDescription>{mode.description}</CardDescription>
              </CardHeader>
            </Card>
          ))}
        </div>
      </div>

      {/* Step 2: Select Persona */}
      {selectedMode && (
        <div className="space-y-4">
          <h2 className="text-lg font-semibold">2. Choose Your Sparring Partner</h2>
          {personas?.length ? (
            <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-3">
              {personas.map((persona) => (
                <div
                  key={persona.id}
                  className={`cursor-pointer transition-all rounded-lg ${
                    selectedPersona === persona.id
                      ? "ring-2 ring-primary"
                      : ""
                  }`}
                  onClick={() => setSelectedPersona(persona.id)}
                >
                  <PersonaCard persona={persona} compact />
                </div>
              ))}
            </div>
          ) : (
            <Card>
              <CardContent className="flex items-center justify-center py-8">
                <div className="text-center">
                  <Users className="h-12 w-12 text-muted-foreground mx-auto mb-4" />
                  <p className="text-muted-foreground">
                    No personas available. Ask your IR team to set them up.
                  </p>
                </div>
              </CardContent>
            </Card>
          )}
        </div>
      )}

      {/* Step 3: Select Event (Optional but recommended) - Skip if pre-selected */}
      {selectedMode && selectedPersona && (
        <div className="space-y-4">
          <div className="flex items-center gap-2">
            <h2 className="text-lg font-semibold">3. Event Context</h2>
            {preSelectedEventId && selectedEvent === preSelectedEventId ? (
              <Badge variant="default" className="text-xs bg-primary">
                <CheckCircle2 className="h-3 w-3 mr-1" />
                Auto-selected
              </Badge>
            ) : (
              <Badge variant="outline" className="text-xs">Recommended</Badge>
            )}
          </div>
          {!(preSelectedEventId && selectedEvent === preSelectedEventId) && (
            <p className="text-sm text-muted-foreground">
              Choose an upcoming event to practice with questions grounded in your actual materials (earnings decks, investor presentations, etc.)
            </p>
          )}
          
          {events && events.length > 0 ? (
            <div className="space-y-3">
              <Select value={selectedEvent || ""} onValueChange={setSelectedEvent}>
                <SelectTrigger className="w-full md:w-[400px]">
                  <SelectValue placeholder="Select an event with materials..." />
                </SelectTrigger>
                <SelectContent>
                  {events.map((event) => (
                    <SelectItem key={event.id} value={event.id}>
                      <div className="flex items-center gap-2">
                        <Calendar className="h-4 w-4 text-muted-foreground" />
                        <span>{event.title}</span>
                        <span className="text-muted-foreground">
                          ({format(new Date(event.event_date), "MMM d")})
                        </span>
                        <Badge variant="secondary" className="ml-2">
                          <FileText className="h-3 w-3 mr-1" />
                          {event.materialCount} docs
                        </Badge>
                      </div>
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>

              {selectedEventData && (
                <Card className="bg-muted/50">
                  <CardContent className="py-4">
                    <div className="flex items-start gap-3">
                      <Calendar className="h-5 w-5 text-primary mt-0.5" />
                      <div>
                        <p className="font-medium">{selectedEventData.title}</p>
                        <p className="text-sm text-muted-foreground">
                          {format(new Date(selectedEventData.event_date), "MMMM d, yyyy")} • {selectedEventData.materialCount} materials attached
                        </p>
                        {selectedEventData.description && (
                          <p className="text-sm mt-1">{selectedEventData.description}</p>
                        )}
                      </div>
                    </div>
                  </CardContent>
                </Card>
              )}

              <Button 
                variant="ghost" 
                size="sm" 
                onClick={() => setSelectedEvent(null)}
                className={selectedEvent ? "" : "hidden"}
              >
                Practice without event context
              </Button>
            </div>
          ) : (
            <Card className="bg-muted/50">
              <CardContent className="py-6">
                <div className="text-center text-muted-foreground">
                  <FileText className="h-8 w-8 mx-auto mb-2 opacity-50" />
                  <p className="text-sm">No events with materials available.</p>
                  <p className="text-xs mt-1">
                    Ask your IR team to upload materials to upcoming events for document-grounded practice.
                  </p>
                </div>
              </CardContent>
            </Card>
          )}
        </div>
      )}

      {/* Start Button */}
      {selectedMode && selectedPersona && (
        <div className="flex justify-center pt-4">
          <Button size="lg" onClick={startSession} className="px-8">
            <Play className="mr-2 h-5 w-5" />
            Start Practice Session
            {selectedEvent && (
              <Badge variant="secondary" className="ml-2">
                With Documents
              </Badge>
            )}
          </Button>
        </div>
      )}
    </div>
  );
}
