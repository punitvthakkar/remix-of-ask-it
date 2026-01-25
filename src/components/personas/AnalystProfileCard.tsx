import { Badge } from "@/components/ui/badge";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Checkbox } from "@/components/ui/checkbox";
import { Separator } from "@/components/ui/separator";
import { 
  User, 
  Brain, 
  BarChart3,
  MessageSquare,
  Target,
  Quote,
} from "lucide-react";
import type { ExtractedAnalystProfile } from "@/types/analyst";
import { 
  getStanceColor, 
  getFollowUpColor, 
  getManagementStanceLabel,
  getFollowUpLabel 
} from "@/lib/personaUtils";

interface AnalystProfileCardProps {
  profile: ExtractedAnalystProfile;
  isSelected: boolean;
  onToggleSelect: () => void;
  isUpdate?: boolean;
}

export function AnalystProfileCard({ profile, isSelected, onToggleSelect, isUpdate }: AnalystProfileCardProps) {
  // Safely extract values with fallbacks
  const analystName = profile?.analyst_id?.name || 'Unknown Analyst';
  const analystFirm = profile?.analyst_id?.firm;
  const coverageSignals = profile?.analyst_id?.coverage_signals || [];
  
  const stance = profile?.interaction_patterns?.management_stance || 'neutral_professional';
  const followUp = profile?.interaction_patterns?.follow_up_probability || 'medium';
  
  const mentalModel = profile?.cognitive_profile?.primary_mental_model || 'Not specified';
  const metricHierarchy = profile?.cognitive_profile?.metric_hierarchy || [];
  
  const questionDna = profile?.question_dna;
  const signaturePhrases = questionDna?.signature_phrases || [];
  
  const predictiveIndicators = profile?.predictive_indicators;
  const topicsOnBeat = predictiveIndicators?.likely_topics_given_beat || [];
  const topicsOnMiss = predictiveIndicators?.likely_topics_given_miss || [];
  
  const sampleQuestions = profile?.sample_questions || [];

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
              <CardTitle className="text-lg">{analystName}</CardTitle>
              {analystFirm && (
                <p className="text-sm text-muted-foreground">{analystFirm}</p>
              )}
            </div>
          </div>
          <div className="flex gap-2">
            <Badge className={getStanceColor(stance)}>
              {getManagementStanceLabel(stance)}
            </Badge>
            <Badge className={getFollowUpColor(followUp)}>
              {getFollowUpLabel(followUp)}
            </Badge>
          </div>
        </div>
      </CardHeader>

      <CardContent className="pt-4 space-y-4">
        {/* Mental Model */}
        <div className="space-y-2">
          <div className="flex items-center gap-2 text-sm font-medium">
            <Brain className="h-4 w-4 text-primary" />
            Mental Model
          </div>
          <p className="text-sm text-muted-foreground italic">
            "{mentalModel}"
          </p>
        </div>

        <Separator />

        {/* Key Metrics */}
        {metricHierarchy.length > 0 && (
          <>
            <div className="space-y-2">
              <div className="flex items-center gap-2 text-sm font-medium">
                <BarChart3 className="h-4 w-4 text-primary" />
                Key Metrics
              </div>
              <div className="space-y-1">
                {metricHierarchy.slice(0, 3).map((m, i) => (
                  <div key={i} className="text-sm">
                    <span className="font-medium">{m?.metric || 'Unknown'}</span>
                    <span className="text-muted-foreground"> — triggers on {m?.trigger_threshold || 'N/A'}</span>
                  </div>
                ))}
              </div>
            </div>
            <Separator />
          </>
        )}

        {/* Question Style */}
        <div className="space-y-2">
          <div className="flex items-center gap-2 text-sm font-medium">
            <MessageSquare className="h-4 w-4 text-primary" />
            Question Style
          </div>
          <div className="text-sm text-muted-foreground">
            {questionDna?.structural_pattern?.setup_style && (
              <span className="capitalize">
                {questionDna.structural_pattern.setup_style.replace(/_/g, ' ')}
              </span>
            )}
            {questionDna?.structural_pattern?.question_density && (
              <span> → {questionDna.structural_pattern.question_density.replace(/_/g, ' ')}</span>
            )}
            {questionDna?.structural_pattern?.closing_style && (
              <span> → {questionDna.structural_pattern.closing_style.replace(/_/g, ' ')}</span>
            )}
            {!questionDna?.structural_pattern && (
              <span>Not specified</span>
            )}
          </div>
          {signaturePhrases.length > 0 && (
            <div className="flex flex-wrap gap-1">
              {signaturePhrases.slice(0, 4).map((phrase, i) => (
                <Badge key={i} variant="outline" className="text-xs">
                  "{phrase}"
                </Badge>
              ))}
            </div>
          )}
        </div>

        <Separator />

        {/* Predictive Triggers */}
        <div className="space-y-2">
          <div className="flex items-center gap-2 text-sm font-medium">
            <Target className="h-4 w-4 text-primary" />
            Predictive Triggers
          </div>
          <div className="grid grid-cols-2 gap-2 text-sm">
            {topicsOnBeat.length > 0 && (
              <div>
                <span className="text-green-600 dark:text-green-400 font-medium">If beat:</span>{" "}
                <span className="text-muted-foreground">
                  {topicsOnBeat.slice(0, 2).join(", ")}
                </span>
              </div>
            )}
            {topicsOnMiss.length > 0 && (
              <div>
                <span className="text-red-600 dark:text-red-400 font-medium">If miss:</span>{" "}
                <span className="text-muted-foreground">
                  {topicsOnMiss.slice(0, 2).join(", ")}
                </span>
              </div>
            )}
            {topicsOnBeat.length === 0 && topicsOnMiss.length === 0 && (
              <div className="text-muted-foreground col-span-2">Not specified</div>
            )}
          </div>
        </div>

        {/* Sample Question */}
        {sampleQuestions.length > 0 && sampleQuestions[0]?.verbatim && (
          <>
            <Separator />
            <div className="space-y-2 bg-muted/50 p-3 rounded-lg">
              <div className="flex items-center gap-2 text-sm font-medium">
                <Quote className="h-4 w-4 text-muted-foreground" />
                Sample Question
              </div>
              <blockquote className="text-sm italic border-l-2 border-primary pl-3">
                "{sampleQuestions[0].verbatim}"
              </blockquote>
              {sampleQuestions[0].pattern_it_demonstrates && (
                <p className="text-xs text-muted-foreground">
                  Pattern: {sampleQuestions[0].pattern_it_demonstrates}
                </p>
              )}
            </div>
          </>
        )}

        {/* Coverage Signals */}
        {coverageSignals.length > 0 && (
          <div className="flex flex-wrap gap-1 pt-2">
            {coverageSignals.slice(0, 4).map((signal, i) => (
              <Badge key={i} variant="secondary" className="text-xs">
                {signal}
              </Badge>
            ))}
          </div>
        )}
      </CardContent>
    </Card>
  );
}
