import { Badge } from "@/components/ui/badge";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Checkbox } from "@/components/ui/checkbox";
import { Separator } from "@/components/ui/separator";
import { 
  User, 
  Target, 
  Brain, 
  MessageSquare,
  Quote,
} from "lucide-react";
import type { ExtractedAnalystProfile } from "@/types/analyst";

interface AnalystProfileCardProps {
  profile: ExtractedAnalystProfile;
  isSelected: boolean;
  onToggleSelect: () => void;
  isUpdate?: boolean;
}

export function AnalystProfileCard({ profile, isSelected, onToggleSelect, isUpdate }: AnalystProfileCardProps) {
  // Safely access nested properties with fallbacks
  const tacticalProfile = profile?.tacticalProfile ?? {
    primaryFocus: 'Unknown',
    impliedThesis: '',
    positioningBias: 'Neutral',
    industryDepth: 'Unknown',
  };
  
  const behavioralProfile = profile?.behavioralProfile ?? {
    interactionStyle: 'Unknown',
    egoLevel: 'Unknown',
    cognitiveBias: 'Unknown',
  };
  
  const strategicRecommendation = profile?.strategicRecommendation ?? {
    howToHandle: 'No recommendation available',
    riskLevel: 'Medium',
  };
  
  const evidence = profile?.evidence ?? {
    quote: '',
    reasoning: '',
  };
  
  const suggestedTraits = profile?.suggestedTraits ?? {
    aggressiveness: 5,
    skepticism: 5,
    follow_up_persistence: 5,
    focus_areas: [],
    style: 'Unknown',
  };

  const getRiskColor = (risk: string) => {
    const riskLower = risk?.toLowerCase() ?? 'medium';
    switch (riskLower) {
      case "low": return "bg-green-100 text-green-800 dark:bg-green-900 dark:text-green-200";
      case "medium": return "bg-yellow-100 text-yellow-800 dark:bg-yellow-900 dark:text-yellow-200";
      case "high": return "bg-red-100 text-red-800 dark:bg-red-900 dark:text-red-200";
      default: return "bg-muted text-muted-foreground";
    }
  };

  const getBiasColor = (bias: string) => {
    const biasLower = bias?.toLowerCase() ?? '';
    if (biasLower.includes("bull")) return "text-green-600 dark:text-green-400";
    if (biasLower.includes("bear")) return "text-red-600 dark:text-red-400";
    return "text-muted-foreground";
  };

  // Early return if profile is completely invalid
  if (!profile || !profile.name) {
    return (
      <Card className="overflow-hidden border-destructive/50 bg-destructive/5">
        <CardContent className="p-4">
          <p className="text-sm text-destructive">Invalid profile data received from AI</p>
        </CardContent>
      </Card>
    );
  }

  return (
    <Card 
      className={`overflow-hidden cursor-pointer transition-all ${
        isSelected ? "ring-2 ring-primary" : "hover:border-primary/50"
      }`}
      onClick={onToggleSelect}
    >
      <CardHeader className="bg-muted/50 pb-3">
        <div className="flex items-start justify-between">
          <div className="flex items-center gap-3">
            <Checkbox
              checked={isSelected}
              onCheckedChange={onToggleSelect}
              onClick={(e) => e.stopPropagation()}
            />
            <div className="h-10 w-10 rounded-full bg-primary flex items-center justify-center">
              <User className="h-5 w-5 text-primary-foreground" />
            </div>
            <div>
              <CardTitle className="text-lg">{profile.name}</CardTitle>
              {profile.firm && (
                <p className="text-sm text-muted-foreground">{profile.firm}</p>
              )}
            </div>
          </div>
          <Badge className={getRiskColor(strategicRecommendation.riskLevel)}>
            {strategicRecommendation.riskLevel} Risk
          </Badge>
        </div>
      </CardHeader>

      <CardContent className="pt-4 space-y-4">
        {/* Tactical Profile */}
        <div className="space-y-2">
          <div className="flex items-center gap-2 text-sm font-medium">
            <Target className="h-4 w-4 text-primary" />
            Tactical Profile
          </div>
          <div className="grid grid-cols-2 gap-2 text-sm">
            <div>
              <span className="text-muted-foreground">Focus:</span>{" "}
              <span className="font-medium">{tacticalProfile.primaryFocus}</span>
            </div>
            <div>
              <span className="text-muted-foreground">Bias:</span>{" "}
              <span className={`font-medium ${getBiasColor(tacticalProfile.positioningBias)}`}>
                {tacticalProfile.positioningBias}
              </span>
            </div>
            <div className="col-span-2">
              <span className="text-muted-foreground">Depth:</span>{" "}
              <span className="font-medium">{tacticalProfile.industryDepth}</span>
            </div>
          </div>
          {tacticalProfile.impliedThesis && (
            <p className="text-sm text-muted-foreground italic">
              "{tacticalProfile.impliedThesis}"
            </p>
          )}
        </div>

        <Separator />

        {/* Behavioral Profile */}
        <div className="space-y-2">
          <div className="flex items-center gap-2 text-sm font-medium">
            <Brain className="h-4 w-4 text-primary" />
            Behavioral Profile
          </div>
          <div className="flex flex-wrap gap-2">
            <Badge variant="outline">{behavioralProfile.interactionStyle}</Badge>
            <Badge variant="outline">Ego: {behavioralProfile.egoLevel}</Badge>
            <Badge variant="outline">{behavioralProfile.cognitiveBias}</Badge>
          </div>
        </div>

        <Separator />

        {/* Strategic Recommendation */}
        <div className="space-y-2">
          <div className="flex items-center gap-2 text-sm font-medium">
            <MessageSquare className="h-4 w-4 text-primary" />
            How to Handle
          </div>
          <p className="text-sm">{strategicRecommendation.howToHandle}</p>
        </div>

        {/* Evidence */}
        {evidence.quote && (
          <div className="space-y-2 bg-muted/50 p-3 rounded-lg">
            <div className="flex items-center gap-2 text-sm font-medium">
              <Quote className="h-4 w-4 text-muted-foreground" />
              Evidence
            </div>
            <blockquote className="text-sm italic border-l-2 border-primary pl-3">
              "{evidence.quote}"
            </blockquote>
            {evidence.reasoning && (
              <p className="text-xs text-muted-foreground">{evidence.reasoning}</p>
            )}
          </div>
        )}

        {/* Suggested Traits Preview */}
        <div className="flex flex-wrap gap-2">
          <Badge variant="secondary" className="text-xs">
            Aggression: {suggestedTraits.aggressiveness}/10
          </Badge>
          <Badge variant="secondary" className="text-xs">
            Skepticism: {suggestedTraits.skepticism}/10
          </Badge>
          {(suggestedTraits.focus_areas ?? []).slice(0, 2).map((area) => (
            <Badge key={area} variant="outline" className="text-xs capitalize">
              {area.replace(/_/g, " ")}
            </Badge>
          ))}
        </div>
      </CardContent>
    </Card>
  );
}
