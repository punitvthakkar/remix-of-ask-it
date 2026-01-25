import { useState, useCallback } from "react";
import { useDropzone } from "react-dropzone";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { Upload, FileText, Loader2, Sparkles, AlertCircle, Check } from "lucide-react";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
  DialogFooter,
} from "@/components/ui/dialog";

import { Alert, AlertDescription } from "@/components/ui/alert";
import { Checkbox } from "@/components/ui/checkbox";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/contexts/AuthContext";
import { toast } from "sonner";
import { AnalystProfileCard } from "./AnalystProfileCard";
import { extractTextFromPdf } from "@/lib/pdfUtils";
import type { ExtractedAnalystProfile } from "@/types/analyst";

interface TranscriptAnalyzerProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  existingPersonaId?: string;
  existingPersonaName?: string;
  onComplete?: () => void;
}

export function TranscriptAnalyzer({
  open,
  onOpenChange,
  existingPersonaId,
  existingPersonaName,
  onComplete,
}: TranscriptAnalyzerProps) {
  const { profile } = useAuth();
  const queryClient = useQueryClient();
  const [transcriptText, setTranscriptText] = useState("");
  const [fileName, setFileName] = useState<string | null>(null);
  const [isExtractingPdf, setIsExtractingPdf] = useState(false);
  const [extractedProfiles, setExtractedProfiles] = useState<ExtractedAnalystProfile[]>([]);
  const [selectedProfiles, setSelectedProfiles] = useState<Set<number>>(new Set());
  const [isSavingAll, setIsSavingAll] = useState(false);

  const analyzeMutation = useMutation({
    mutationFn: async (text: string) => {
      const { data, error } = await supabase.functions.invoke("analyze-transcript", {
        body: { transcriptText: text, existingPersonaId },
      });
      
      if (error) throw error;
      if (data?.error) throw new Error(data.error);
      
      // Validate the response structure
      const profiles = data?.profiles;
      if (!profiles || !Array.isArray(profiles)) {
        throw new Error("Invalid response: expected an array of profiles");
      }
      
      // Filter out any invalid profiles and validate structure
      const validProfiles = profiles.filter((p): p is ExtractedAnalystProfile => {
        return p && typeof p === 'object' && typeof p.name === 'string' && p.name.length > 0;
      });
      
      if (validProfiles.length === 0) {
        throw new Error("No valid analyst profiles found in the transcript. Make sure it contains Q&A with named analysts.");
      }
      
      return validProfiles;
    },
    onSuccess: (profiles) => {
      setExtractedProfiles(profiles);
      // Auto-select all profiles by default
      setSelectedProfiles(new Set(profiles.map((_, i) => i)));
      toast.success(`Extracted ${profiles.length} analyst profile(s)`);
    },
    onError: (error) => {
      console.error("Analysis error:", error);
      toast.error(error instanceof Error ? error.message : "Failed to analyze transcript");
    },
  });

  const savePersona = async (profileData: ExtractedAnalystProfile) => {
    // Validate organization_id exists
    if (!profile?.organization_id) {
      throw new Error("No organization found. Please complete your profile setup first.");
    }

    // Get the current user session for created_by
    const { data: { user } } = await supabase.auth.getUser();
    if (!user) {
      throw new Error("You must be logged in to save personas.");
    }

    // Safely access nested properties with fallbacks
    const impliedThesis = profileData?.tacticalProfile?.impliedThesis ?? 'No thesis available';
    const howToHandle = profileData?.strategicRecommendation?.howToHandle ?? 'No recommendation available';

    const personaData = {
      name: profileData.firm 
        ? `${profileData.name} (${profileData.firm})`
        : profileData.name,
      description: `${impliedThesis}..${howToHandle}`,
      traits: {
        aggressiveness: profileData?.suggestedTraits?.aggressiveness ?? 5,
        skepticism: profileData?.suggestedTraits?.skepticism ?? 5,
        follow_up_persistence: profileData?.suggestedTraits?.follow_up_persistence ?? 5,
        focus_areas: profileData?.suggestedTraits?.focus_areas ?? [],
        style: profileData?.suggestedTraits?.style ?? 'analytical',
      },
      sample_questions: profileData.sampleQuestions ?? [],
      organization_id: profile.organization_id,
      created_by: user.id,
      is_preset: false,
      is_active: true,
    };

    if (existingPersonaId) {
      // For updates, don't change created_by
      const { created_by, ...updateData } = personaData;
      const { error } = await supabase
        .from("personas")
        .update(updateData)
        .eq("id", existingPersonaId);
      if (error) throw error;
    } else {
      const { error } = await supabase
        .from("personas")
        .insert(personaData);
      if (error) throw error;
    }
  };

  const handleSaveSelected = async () => {
    if (selectedProfiles.size === 0) {
      toast.error("Please select at least one persona to save");
      return;
    }

    setIsSavingAll(true);
    try {
      const profilesToSave = extractedProfiles.filter((_, i) => selectedProfiles.has(i));
      
      for (const profileData of profilesToSave) {
        await savePersona(profileData);
      }

      queryClient.invalidateQueries({ queryKey: ["personas"] });
      toast.success(`Saved ${profilesToSave.length} persona(s)!`);
      onOpenChange(false);
      resetState();
      onComplete?.();
    } catch (error) {
      console.error("Save error:", error);
      toast.error(error instanceof Error ? error.message : "Failed to save personas");
    } finally {
      setIsSavingAll(false);
    }
  };

  const toggleProfile = (index: number) => {
    setSelectedProfiles(prev => {
      const next = new Set(prev);
      if (next.has(index)) {
        next.delete(index);
      } else {
        next.add(index);
      }
      return next;
    });
  };

  const toggleAll = () => {
    if (selectedProfiles.size === extractedProfiles.length) {
      setSelectedProfiles(new Set());
    } else {
      setSelectedProfiles(new Set(extractedProfiles.map((_, i) => i)));
    }
  };

  const onDrop = useCallback(async (acceptedFiles: File[]) => {
    const file = acceptedFiles[0];
    if (!file) return;

    setFileName(file.name);

    if (file.type === "application/pdf") {
      setIsExtractingPdf(true);
      try {
        const text = await extractTextFromPdf(file);
        setTranscriptText(text);
        toast.success("PDF text extracted successfully");
      } catch (error) {
        console.error("PDF extraction error:", error);
        toast.error("Failed to extract text from PDF. Please try pasting the text directly.");
      } finally {
        setIsExtractingPdf(false);
      }
    } else {
      // Text file
      const reader = new FileReader();
      reader.onload = (e) => {
        const text = e.target?.result as string;
        setTranscriptText(text);
      };
      reader.readAsText(file);
    }
  }, []);

  const { getRootProps, getInputProps, isDragActive } = useDropzone({
    onDrop,
    accept: {
      "text/plain": [".txt"],
      "application/pdf": [".pdf"],
    },
    maxFiles: 1,
  });

  const resetState = () => {
    setTranscriptText("");
    setFileName(null);
    setExtractedProfiles([]);
    setSelectedProfiles(new Set());
  };

  const handleAnalyze = () => {
    if (!transcriptText.trim()) {
      toast.error("Please provide transcript text");
      return;
    }
    analyzeMutation.mutate(transcriptText);
  };

  return (
    <Dialog open={open} onOpenChange={(isOpen) => {
      if (!isOpen) resetState();
      onOpenChange(isOpen);
    }}>
      <DialogContent className="max-w-4xl max-h-[90vh] flex flex-col overflow-hidden">
        <DialogHeader className="flex-shrink-0">
          <DialogTitle className="flex items-center gap-2">
            <Sparkles className="h-5 w-5 text-primary" />
            {existingPersonaId 
              ? `Update ${existingPersonaName} from Transcript`
              : "Extract Analyst Personas from Transcript"
            }
          </DialogTitle>
          <DialogDescription>
            Upload a concall transcript (PDF or TXT) to automatically extract analyst profiles and create personas.
          </DialogDescription>
        </DialogHeader>

        <div className="flex-1 overflow-y-auto min-h-0 pr-2">
          {extractedProfiles.length === 0 ? (
            <div className="space-y-4 py-2">
              {/* Dropzone */}
              <div
                {...getRootProps()}
                className={`border-2 border-dashed rounded-lg p-6 text-center cursor-pointer transition-colors ${
                  isDragActive 
                    ? "border-primary bg-primary/5" 
                    : "border-muted-foreground/25 hover:border-primary/50"
                } ${isExtractingPdf ? "pointer-events-none opacity-50" : ""}`}
              >
                <input {...getInputProps()} />
                {isExtractingPdf ? (
                  <>
                    <Loader2 className="h-8 w-8 mx-auto text-primary animate-spin mb-2" />
                    <p className="text-primary font-medium text-sm">Extracting text from PDF...</p>
                  </>
                ) : (
                  <>
                    <Upload className="h-8 w-8 mx-auto text-muted-foreground mb-2" />
                    {isDragActive ? (
                      <p className="text-primary text-sm">Drop the transcript here...</p>
                    ) : (
                      <div>
                        <p className="font-medium text-sm">Drop transcript file here, or click to select</p>
                        <p className="text-xs text-muted-foreground mt-1">
                          Supports PDF and TXT files
                        </p>
                      </div>
                    )}
                  </>
                )}
              </div>

              {fileName && (
                <div className="flex items-center gap-2 p-2 bg-muted rounded-lg">
                  <FileText className="h-4 w-4 text-muted-foreground" />
                  <span className="text-sm font-medium">{fileName}</span>
                  {transcriptText && (
                    <span className="text-xs text-muted-foreground ml-auto">
                      {transcriptText.length.toLocaleString()} characters
                    </span>
                  )}
                </div>
              )}

              {/* Text input */}
              <div className="space-y-2">
                <label className="text-sm font-medium">Or paste transcript text directly:</label>
                <textarea
                  value={transcriptText}
                  onChange={(e) => setTranscriptText(e.target.value)}
                  placeholder="Paste the Q&A section of the earnings call transcript here..."
                  className="w-full h-28 p-3 border rounded-lg bg-background resize-none focus:outline-none focus:ring-2 focus:ring-primary text-sm"
                />
              </div>

              <Alert className="py-2">
                <AlertCircle className="h-4 w-4" />
                <AlertDescription className="text-xs">
                  For best results, include the full Q&A portion of the earnings call with analyst names visible.
                </AlertDescription>
              </Alert>
            </div>
          ) : (
            <div className="space-y-4">
              <div className="flex items-center justify-between">
                <div className="flex items-center gap-3">
                  <Checkbox
                    checked={selectedProfiles.size === extractedProfiles.length}
                    onCheckedChange={toggleAll}
                    id="select-all"
                  />
                  <label htmlFor="select-all" className="text-sm text-muted-foreground cursor-pointer">
                    {selectedProfiles.size === extractedProfiles.length ? "Deselect all" : "Select all"} 
                    ({selectedProfiles.size} of {extractedProfiles.length} selected)
                  </label>
                </div>
                <Button variant="outline" size="sm" onClick={resetState}>
                  Analyze Another
                </Button>
              </div>

              <div className="grid gap-4">
                {extractedProfiles.map((extractedProfile, index) => (
                  <AnalystProfileCard
                    key={index}
                    profile={extractedProfile}
                    isSelected={selectedProfiles.has(index)}
                    onToggleSelect={() => toggleProfile(index)}
                    isUpdate={!!existingPersonaId}
                  />
                ))}
              </div>
            </div>
          )}
        </div>

        <DialogFooter className="border-t pt-4 mt-4">
          <Button variant="outline" onClick={() => onOpenChange(false)}>
            Cancel
          </Button>
          {extractedProfiles.length === 0 ? (
            <Button 
              onClick={handleAnalyze}
              disabled={!transcriptText.trim() || analyzeMutation.isPending || isExtractingPdf}
            >
              {analyzeMutation.isPending ? (
                <>
                  <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                  Analyzing...
                </>
              ) : (
                <>
                  <Sparkles className="mr-2 h-4 w-4" />
                  Analyze Transcript
                </>
              )}
            </Button>
          ) : (
            <Button 
              onClick={handleSaveSelected}
              disabled={selectedProfiles.size === 0 || isSavingAll}
            >
              {isSavingAll ? (
                <>
                  <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                  Saving...
                </>
              ) : (
                <>
                  <Check className="mr-2 h-4 w-4" />
                  Save {selectedProfiles.size} Persona{selectedProfiles.size !== 1 ? 's' : ''}
                </>
              )}
            </Button>
          )}
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
