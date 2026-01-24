import { useState } from "react";
import { useNavigate } from "react-router-dom";
import { useQuery } from "@tanstack/react-query";
import { Play, Zap, BookOpen, ArrowLeft, Users } from "lucide-react";
import { Button } from "@/components/ui/button";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { PersonaCard } from "@/components/shared/PersonaCard";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/contexts/AuthContext";
import { parsePersonaTraits } from "@/lib/personaUtils";
import type { Persona, SessionType } from "@/types/database";

export function PracticeModePage() {
  const navigate = useNavigate();
  const { profile } = useAuth();
  const [selectedMode, setSelectedMode] = useState<SessionType | null>(null);
  const [selectedPersona, setSelectedPersona] = useState<string | null>(null);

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

  const startSession = () => {
    if (!selectedMode || !selectedPersona) return;
    navigate(`/exec/practice/session?mode=${selectedMode}&persona=${selectedPersona}`);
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

      {/* Start Button */}
      {selectedMode && selectedPersona && (
        <div className="flex justify-center pt-4">
          <Button size="lg" onClick={startSession} className="px-8">
            <Play className="mr-2 h-5 w-5" />
            Start Practice Session
          </Button>
        </div>
      )}
    </div>
  );
}
