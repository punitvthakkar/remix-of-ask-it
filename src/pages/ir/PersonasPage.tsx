import { useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { Plus, Search, Sparkles } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { PersonaCard } from "@/components/shared/PersonaCard";
import { EmptyState } from "@/components/shared/EmptyState";
import { TranscriptAnalyzer } from "@/components/personas/TranscriptAnalyzer";
import { PersonaDetailDialog } from "@/components/personas/PersonaDetailDialog";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/contexts/AuthContext";
import { parsePersonaTraits } from "@/lib/personaUtils";
import type { Persona } from "@/types/database";

export function PersonasPage() {
  const { profile } = useAuth();
  const [searchQuery, setSearchQuery] = useState("");
  const [analyzerOpen, setAnalyzerOpen] = useState(false);
  const [selectedPersonaForUpdate, setSelectedPersonaForUpdate] = useState<{
    id: string;
    name: string;
  } | null>(null);
  const [selectedPersona, setSelectedPersona] = useState<Persona | null>(null);
  const [detailDialogOpen, setDetailDialogOpen] = useState(false);

  const { data: personas, isLoading } = useQuery({
    queryKey: ["personas", profile?.organization_id],
    queryFn: async () => {
      const { data, error } = await supabase
        .from("personas")
        .select("*")
        .or(`organization_id.eq.${profile?.organization_id},is_preset.eq.true`)
        .eq("is_active", true)
        .order("is_preset", { ascending: false });

      if (error) throw error;
      return data.map((p) => ({
        ...p,
        traits: parsePersonaTraits(p.traits),
      })) as Persona[];
    },
    enabled: !!profile?.organization_id,
  });

  const presetPersonas = personas?.filter((p) => p.is_preset) || [];
  const customPersonas = personas?.filter((p) => !p.is_preset) || [];

  const filterPersonas = (list: Persona[]) =>
    list.filter((p) =>
      p.name.toLowerCase().includes(searchQuery.toLowerCase())
    );

  const handleUpdateFromTranscript = (persona: Persona) => {
    setSelectedPersonaForUpdate({ id: persona.id, name: persona.name });
    setAnalyzerOpen(true);
  };

  const handlePersonaClick = (persona: Persona) => {
    setSelectedPersona(persona);
    setDetailDialogOpen(true);
  };

  return (
    <div className="space-y-6">
      <div className="flex items-center gap-4">
        <div className="relative flex-1">
          <Search className="absolute left-3 top-2.5 h-4 w-4 text-muted-foreground" />
          <Input
            placeholder="Search personas..."
            className="pl-9"
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
          />
        </div>
        <Button
          variant="outline"
          onClick={() => {
            setSelectedPersonaForUpdate(null);
            setAnalyzerOpen(true);
          }}
        >
          <Sparkles className="mr-2 h-4 w-4" />
          From Transcript
        </Button>
        <Button>
          <Plus className="mr-2 h-4 w-4" />
          Create Persona
        </Button>
      </div>

      <Tabs defaultValue="preset" className="space-y-4">
        <TabsList>
          <TabsTrigger value="preset">
            Preset ({presetPersonas.length})
          </TabsTrigger>
          <TabsTrigger value="custom">
            Custom ({customPersonas.length})
          </TabsTrigger>
        </TabsList>

        <TabsContent value="preset" className="space-y-4">
          {isLoading ? (
            <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-3">
              {[1, 2, 3].map((i) => (
                <div key={i} className="h-48 rounded-lg bg-muted animate-pulse" />
              ))}
            </div>
          ) : filterPersonas(presetPersonas).length ? (
            <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-3">
              {filterPersonas(presetPersonas).map((persona) => (
                <PersonaCard 
                  key={persona.id} 
                  persona={persona} 
                  onClick={() => handlePersonaClick(persona)}
                />
              ))}
            </div>
          ) : (
            <EmptyState
              icon={Search}
              title="No preset personas found"
              description="Try adjusting your search"
            />
          )}
        </TabsContent>

        <TabsContent value="custom" className="space-y-4">
          {filterPersonas(customPersonas).length ? (
            <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-3">
              {filterPersonas(customPersonas).map((persona) => (
                <PersonaCard
                  key={persona.id}
                  persona={persona}
                  onClick={() => handlePersonaClick(persona)}
                  onUpdateFromTranscript={() => handleUpdateFromTranscript(persona)}
                />
              ))}
            </div>
          ) : (
            <EmptyState
              icon={Plus}
              title="No custom personas"
              description="Create your own AI investor personas or extract them from transcripts"
              action={
                <div className="flex gap-2">
                  <Button
                    variant="outline"
                    onClick={() => {
                      setSelectedPersonaForUpdate(null);
                      setAnalyzerOpen(true);
                    }}
                  >
                    <Sparkles className="mr-2 h-4 w-4" />
                    From Transcript
                  </Button>
                  <Button>
                    <Plus className="mr-2 h-4 w-4" />
                    Create Persona
                  </Button>
                </div>
              }
            />
          )}
        </TabsContent>
      </Tabs>

      <TranscriptAnalyzer
        open={analyzerOpen}
        onOpenChange={setAnalyzerOpen}
        existingPersonaId={selectedPersonaForUpdate?.id}
        existingPersonaName={selectedPersonaForUpdate?.name}
      />

      <PersonaDetailDialog
        persona={selectedPersona}
        open={detailDialogOpen}
        onOpenChange={setDetailDialogOpen}
      />
    </div>
  );
}
