import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Separator } from "@/components/ui/separator";
import { 
  User, 
  Target, 
  Brain, 
  MessageSquare, 
  AlertTriangle,
  Quote,
  Save,
  Loader2,
  RefreshCw
} from "lucide-react";
import type { ExtractedAnalystProfile } from "@/types/analyst";

interface AnalystProfileCardProps {
  profile: ExtractedAnalystProfile;
  onSave: () => void;
  isSaving: boolean;
  isUpdate?: boolean;
}

export function AnalystProfileCard({ profile, onSave, isSaving, isUpdate }: AnalystProfileCardProps) {
  const getRiskColor = (risk: string) => {
    switch (risk.toLowerCase()) {
      case "low": return "bg-green-100 text-green-800 dark:bg-green-900 dark:text-green-200";
      case "medium": return "bg-yellow-100 text-yellow-800 dark:bg-yellow-900 dark:text-yellow-200";
      case "high": return "bg-red-100 text-red-800 dark:bg-red-900 dark:text-red-200";
      default: return "bg-muted text-muted-foreground";
    }
  };

  const getBiasColor = (bias: string) => {
    if (bias.toLowerCase().includes("bull")) return "text-green-600 dark:text-green-400";
    if (bias.toLowerCase().includes("bear")) return "text-red-600 dark:text-red-400";
    return "text-muted-foreground";
  };

  return (
    <Card className="overflow-hidden">
      <CardHeader className="bg-muted/50 pb-3">
        <div className="flex items-start justify-between">
          <div className="flex items-center gap-3">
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
          <Badge className={getRiskColor(profile.strategicRecommendation.riskLevel)}>
            {profile.strategicRecommendation.riskLevel} Risk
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
              <span className="font-medium">{profile.tacticalProfile.primaryFocus}</span>
            </div>
            <div>
              <span className="text-muted-foreground">Bias:</span>{" "}
              <span className={`font-medium ${getBiasColor(profile.tacticalProfile.positioningBias)}`}>
                {profile.tacticalProfile.positioningBias}
              </span>
            </div>
            <div className="col-span-2">
              <span className="text-muted-foreground">Depth:</span>{" "}
              <span className="font-medium">{profile.tacticalProfile.industryDepth}</span>
            </div>
          </div>
          <p className="text-sm text-muted-foreground italic">
            "{profile.tacticalProfile.impliedThesis}"
          </p>
        </div>

        <Separator />

        {/* Behavioral Profile */}
        <div className="space-y-2">
          <div className="flex items-center gap-2 text-sm font-medium">
            <Brain className="h-4 w-4 text-primary" />
            Behavioral Profile
          </div>
          <div className="flex flex-wrap gap-2">
            <Badge variant="outline">{profile.behavioralProfile.interactionStyle}</Badge>
            <Badge variant="outline">Ego: {profile.behavioralProfile.egoLevel}</Badge>
            <Badge variant="outline">{profile.behavioralProfile.cognitiveBias}</Badge>
          </div>
        </div>

        <Separator />

        {/* Strategic Recommendation */}
        <div className="space-y-2">
          <div className="flex items-center gap-2 text-sm font-medium">
            <MessageSquare className="h-4 w-4 text-primary" />
            How to Handle
          </div>
          <p className="text-sm">{profile.strategicRecommendation.howToHandle}</p>
        </div>

        {/* Evidence */}
        <div className="space-y-2 bg-muted/50 p-3 rounded-lg">
          <div className="flex items-center gap-2 text-sm font-medium">
            <Quote className="h-4 w-4 text-muted-foreground" />
            Evidence
          </div>
          <blockquote className="text-sm italic border-l-2 border-primary pl-3">
            "{profile.evidence.quote}"
          </blockquote>
          <p className="text-xs text-muted-foreground">{profile.evidence.reasoning}</p>
        </div>

        {/* Suggested Traits Preview */}
        <div className="flex flex-wrap gap-2">
          <Badge variant="secondary" className="text-xs">
            Aggression: {profile.suggestedTraits.aggressiveness}/10
          </Badge>
          <Badge variant="secondary" className="text-xs">
            Skepticism: {profile.suggestedTraits.skepticism}/10
          </Badge>
          {profile.suggestedTraits.focus_areas.slice(0, 2).map((area) => (
            <Badge key={area} variant="outline" className="text-xs capitalize">
              {area.replace(/_/g, " ")}
            </Badge>
          ))}
        </div>

        <Button 
          className="w-full" 
          onClick={onSave}
          disabled={isSaving}
        >
          {isSaving ? (
            <>
              <Loader2 className="mr-2 h-4 w-4 animate-spin" />
              Saving...
            </>
          ) : isUpdate ? (
            <>
              <RefreshCw className="mr-2 h-4 w-4" />
              Update Persona
            </>
          ) : (
            <>
              <Save className="mr-2 h-4 w-4" />
              Save as Persona
            </>
          )}
        </Button>
      </CardContent>
    </Card>
  );
}
