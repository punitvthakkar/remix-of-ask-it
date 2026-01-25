import { useState, useEffect } from 'react';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogDescription,
  DialogFooter,
} from '@/components/ui/dialog';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Textarea } from '@/components/ui/textarea';
import { Slider } from '@/components/ui/slider';
import { Badge } from '@/components/ui/badge';
import { Avatar, AvatarFallback, AvatarImage } from '@/components/ui/avatar';
import { Separator } from '@/components/ui/separator';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Collapsible, CollapsibleContent, CollapsibleTrigger } from '@/components/ui/collapsible';
import { ScrollArea } from '@/components/ui/scroll-area';
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select';
import { supabase } from '@/integrations/supabase/client';
import { useAuth } from '@/contexts/AuthContext';
import { Persona, PersonaTraits, CognitiveProfile, QuestionDNA, InteractionPatterns, PredictiveIndicators, GenerationGuidance } from '@/types/database';
import { hasCognitiveProfile } from '@/lib/personaUtils';
import { toast } from 'sonner';
import { cn } from '@/lib/utils';
import { 
  Loader2, Pencil, Save, X, ChevronDown, Eye, MessageSquareQuote, 
  Brain, BarChart3, MessageCircle, Target, Lightbulb, Mic2
} from 'lucide-react';

interface PersonaDetailDialogProps {
  persona: Persona | null;
  open: boolean;
  onOpenChange: (open: boolean) => void;
  onDelete?: (personaId: string) => void;
}

const FOCUS_AREA_OPTIONS = [
  'margins', 'cash_flow', 'competitive_moat', 'revenue_growth', 
  'tam', 'market_share', 'risks', 'accounting', 'competition',
  'sustainability', 'diversity', 'governance', 'macro_trends',
  'positioning', 'cycle_resilience', 'guidance', 'capital_allocation',
  'management', 'technology', 'regulatory'
];

const MANAGEMENT_STANCE_OPTIONS = [
  { value: 'prosecutorial', label: 'Prosecutorial', description: 'Hard-hitting, confrontational' },
  { value: 'neutral_professional', label: 'Neutral Professional', description: 'Balanced, fact-focused' },
  { value: 'collaborative', label: 'Collaborative', description: 'Supportive, constructive' },
  { value: 'deferential', label: 'Deferential', description: 'Respectful, non-challenging' },
];

const FOLLOW_UP_OPTIONS = [
  { value: 'high', label: 'High', description: 'Relentless, never lets go' },
  { value: 'medium', label: 'Medium', description: 'Follows up on key gaps' },
  { value: 'low', label: 'Low', description: 'Accepts most answers' },
];

const REASONING_STYLE_OPTIONS = [
  { value: 'first_principles', label: 'First Principles' },
  { value: 'comparative', label: 'Comparative' },
  { value: 'trend_extrapolation', label: 'Trend Extrapolation' },
  { value: 'scenario_based', label: 'Scenario Based' },
  { value: 'model_reconciliation', label: 'Model Reconciliation' },
];

export function PersonaDetailDialog({ 
  persona, 
  open, 
  onOpenChange,
  onDelete 
}: PersonaDetailDialogProps) {
  const { profile } = useAuth();
  const queryClient = useQueryClient();
  const [isEditing, setIsEditing] = useState(false);
  const [showPromptPreview, setShowPromptPreview] = useState(false);
  
  // Form state - Legacy fields
  const [name, setName] = useState('');
  const [thesis, setThesis] = useState('');
  const [coachingNote, setCoachingNote] = useState('');
  const [aggressiveness, setAggressiveness] = useState(5);
  const [skepticism, setSkepticism] = useState(5);
  const [followUpPersistence, setFollowUpPersistence] = useState(5);
  const [style, setStyle] = useState('');
  const [focusAreas, setFocusAreas] = useState<string[]>([]);

  // Form state - Cognitive profile fields
  const [mentalModel, setMentalModel] = useState('');
  const [reasoningStyle, setReasoningStyle] = useState('first_principles');
  const [uncertaintyHandling, setUncertaintyHandling] = useState('');
  const [managementStance, setManagementStance] = useState('neutral_professional');
  const [followUpProbability, setFollowUpProbability] = useState('medium');
  const [satisfactionSignals, setSatisfactionSignals] = useState('');
  const [escalationTriggers, setEscalationTriggers] = useState('');
  const [signaturePhrases, setSignaturePhrases] = useState<string[]>([]);
  const [doPatterns, setDoPatterns] = useState<string[]>([]);
  const [dontPatterns, setDontPatterns] = useState<string[]>([]);
  const [voiceDescription, setVoiceDescription] = useState('');

  // Parse description into thesis and coaching note
  const parseDescription = (desc: string | null | undefined) => {
    if (!desc) return { thesis: '', coaching: '' };
    const parts = desc.split('..');
    if (parts.length >= 2) {
      return {
        thesis: parts[0].trim(),
        coaching: parts.slice(1).join('..').trim()
      };
    }
    return { thesis: desc, coaching: '' };
  };

  // Combine thesis and coaching back to description
  const combineDescription = (thesis: string, coaching: string) => {
    if (coaching.trim()) {
      return `${thesis.trim()}.. ${coaching.trim()}`;
    }
    return thesis.trim();
  };

  // Check if this persona uses cognitive profile
  const usesCognitiveProfile = persona?.traits ? hasCognitiveProfile(persona.traits) : false;

  // Reset form when persona changes
  useEffect(() => {
    if (persona) {
      setName(persona.name);
      const parsed = parseDescription(persona.description);
      setThesis(parsed.thesis);
      setCoachingNote(parsed.coaching);
      
      // Legacy fields
      setAggressiveness(persona.traits.aggressiveness ?? 5);
      setSkepticism(persona.traits.skepticism ?? 5);
      setFollowUpPersistence(persona.traits.follow_up_persistence ?? 5);
      setStyle(persona.traits.style || '');
      setFocusAreas(persona.traits.focus_areas || []);
      
      // Cognitive profile fields
      if (persona.traits.cognitive_profile) {
        setMentalModel(persona.traits.cognitive_profile.primary_mental_model || '');
        setReasoningStyle(persona.traits.cognitive_profile.reasoning_style || 'first_principles');
        setUncertaintyHandling(persona.traits.cognitive_profile.uncertainty_handling || '');
      }
      
      if (persona.traits.interaction_patterns) {
        setManagementStance(persona.traits.interaction_patterns.management_stance || 'neutral_professional');
        setFollowUpProbability(persona.traits.interaction_patterns.follow_up_probability || 'medium');
        setSatisfactionSignals(persona.traits.interaction_patterns.satisfaction_signals || '');
        setEscalationTriggers(persona.traits.interaction_patterns.escalation_triggers || '');
      }
      
      if (persona.traits.question_dna) {
        setSignaturePhrases(persona.traits.question_dna.signature_phrases || []);
      }
      
      if (persona.traits.generation_guidance) {
        setVoiceDescription(persona.traits.generation_guidance.voice_description || '');
        setDoPatterns(persona.traits.generation_guidance.do_patterns || []);
        setDontPatterns(persona.traits.generation_guidance.dont_patterns || []);
      }
      
      setIsEditing(false);
    }
  }, [persona]);

  const updateMutation = useMutation({
    mutationFn: async () => {
      if (!persona) throw new Error('No persona selected');
      
      let updatedTraits: PersonaTraits;
      
      if (usesCognitiveProfile) {
        // Update cognitive profile format
        updatedTraits = {
          ...persona.traits,
          cognitive_profile: {
            ...persona.traits.cognitive_profile,
            primary_mental_model: mentalModel,
            reasoning_style: reasoningStyle,
            uncertainty_handling: uncertaintyHandling,
          } as CognitiveProfile,
          interaction_patterns: {
            ...persona.traits.interaction_patterns,
            management_stance: managementStance,
            follow_up_probability: followUpProbability,
            satisfaction_signals: satisfactionSignals,
            escalation_triggers: escalationTriggers,
          } as InteractionPatterns,
          question_dna: {
            ...persona.traits.question_dna,
            signature_phrases: signaturePhrases,
          } as QuestionDNA,
          generation_guidance: {
            ...persona.traits.generation_guidance,
            voice_description: voiceDescription,
            do_patterns: doPatterns,
            dont_patterns: dontPatterns,
          } as GenerationGuidance,
          // Also update legacy fields for compatibility
          aggressiveness: mapStanceToAggressiveness(managementStance),
          skepticism: mapFollowUpToSkepticism(followUpProbability),
          follow_up_persistence: mapFollowUpToPersistence(followUpProbability),
        };
      } else {
        // Update legacy format
        updatedTraits = {
          aggressiveness,
          skepticism,
          follow_up_persistence: followUpPersistence,
          style,
          focus_areas: focusAreas,
        };
      }

      const { error } = await supabase
        .from('personas')
        .update({
          name,
          description: combineDescription(thesis, coachingNote),
          traits: JSON.parse(JSON.stringify(updatedTraits)),
          updated_at: new Date().toISOString(),
        })
        .eq('id', persona.id);

      if (error) throw error;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['personas'] });
      toast.success('Persona updated successfully');
      setIsEditing(false);
    },
    onError: (error) => {
      console.error('Update error:', error);
      toast.error('Failed to update persona');
    },
  });

  const deleteMutation = useMutation({
    mutationFn: async () => {
      if (!persona) throw new Error('No persona selected');
      
      const { error } = await supabase
        .from('personas')
        .delete()
        .eq('id', persona.id);

      if (error) throw error;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['personas'] });
      toast.success('Persona deleted');
      onOpenChange(false);
      onDelete?.(persona!.id);
    },
    onError: (error) => {
      console.error('Delete error:', error);
      toast.error('Failed to delete persona');
    },
  });

  // Helper functions for legacy field mapping
  function mapStanceToAggressiveness(stance: string): number {
    switch (stance) {
      case 'prosecutorial': return 9;
      case 'neutral_professional': return 6;
      case 'collaborative': return 4;
      case 'deferential': return 2;
      default: return 5;
    }
  }

  function mapFollowUpToSkepticism(probability: string): number {
    switch (probability) {
      case 'high': return 8;
      case 'medium': return 5;
      case 'low': return 3;
      default: return 5;
    }
  }

  function mapFollowUpToPersistence(probability: string): number {
    switch (probability) {
      case 'high': return 9;
      case 'medium': return 5;
      case 'low': return 2;
      default: return 5;
    }
  }

  const getTraitLevel = (value: number) => {
    if (value <= 3) return 'Low';
    if (value <= 6) return 'Medium';
    return 'High';
  };

  const getTraitColor = (value: number) => {
    if (value <= 3) return 'bg-green-100 text-green-800 dark:bg-green-900 dark:text-green-200';
    if (value <= 6) return 'bg-yellow-100 text-yellow-800 dark:bg-yellow-900 dark:text-yellow-200';
    return 'bg-red-100 text-red-800 dark:bg-red-900 dark:text-red-200';
  };

  const getInitials = (name: string) => {
    return name
      .split(' ')
      .map((n) => n[0])
      .join('')
      .toUpperCase()
      .slice(0, 2);
  };

  const toggleFocusArea = (area: string) => {
    setFocusAreas(prev => 
      prev.includes(area) 
        ? prev.filter(a => a !== area)
        : [...prev, area]
    );
  };

  const handleCancel = () => {
    if (persona) {
      setName(persona.name);
      const parsed = parseDescription(persona.description);
      setThesis(parsed.thesis);
      setCoachingNote(parsed.coaching);
      setAggressiveness(persona.traits.aggressiveness ?? 5);
      setSkepticism(persona.traits.skepticism ?? 5);
      setFollowUpPersistence(persona.traits.follow_up_persistence ?? 5);
      setStyle(persona.traits.style || '');
      setFocusAreas(persona.traits.focus_areas || []);
      
      // Reset cognitive profile fields
      if (persona.traits.cognitive_profile) {
        setMentalModel(persona.traits.cognitive_profile.primary_mental_model || '');
        setReasoningStyle(persona.traits.cognitive_profile.reasoning_style || 'first_principles');
        setUncertaintyHandling(persona.traits.cognitive_profile.uncertainty_handling || '');
      }
      if (persona.traits.interaction_patterns) {
        setManagementStance(persona.traits.interaction_patterns.management_stance || 'neutral_professional');
        setFollowUpProbability(persona.traits.interaction_patterns.follow_up_probability || 'medium');
        setSatisfactionSignals(persona.traits.interaction_patterns.satisfaction_signals || '');
        setEscalationTriggers(persona.traits.interaction_patterns.escalation_triggers || '');
      }
      if (persona.traits.question_dna) {
        setSignaturePhrases(persona.traits.question_dna.signature_phrases || []);
      }
      if (persona.traits.generation_guidance) {
        setVoiceDescription(persona.traits.generation_guidance.voice_description || '');
        setDoPatterns(persona.traits.generation_guidance.do_patterns || []);
        setDontPatterns(persona.traits.generation_guidance.dont_patterns || []);
      }
    }
    setIsEditing(false);
  };

  // Build the personality narrative for legacy personas
  const buildPersonalityNarrative = () => {
    let personality = "";
    
    if (aggressiveness >= 8) {
      personality += "You are known for your hard-hitting, confrontational style. You don't let executives off the hook with vague answers. You interrupt when necessary and push back immediately on anything that sounds like spin. ";
    } else if (aggressiveness >= 6) {
      personality += "You have a direct, no-nonsense approach. You ask pointed questions and expect clear answers. ";
    } else if (aggressiveness >= 4) {
      personality += "You are professional and measured, but thorough. You probe for details without being aggressive. ";
    } else {
      personality += "You have a collaborative, supportive style. You help executives articulate their story while still seeking clarity. ";
    }

    if (skepticism >= 8) {
      personality += "You are highly skeptical of management narratives. You look for inconsistencies and always verify claims against data. You assume executives are putting their best spin on things. ";
    } else if (skepticism >= 5) {
      personality += "You maintain healthy skepticism. You trust but verify. ";
    } else {
      personality += "You generally take management at their word while still asking clarifying questions. ";
    }

    if (followUpPersistence >= 8) {
      personality += "You are relentless in follow-ups. If an answer is evasive or incomplete, you will ask the same question again in a different way until you get a real answer.";
    } else if (followUpPersistence >= 5) {
      personality += "You follow up on incomplete answers but know when to move on.";
    }

    return personality;
  };

  // Build cognitive profile prompt preview
  const buildCognitivePromptPreview = () => {
    const cp = persona?.traits.cognitive_profile;
    const ip = persona?.traits.interaction_patterns;
    const qd = persona?.traits.question_dna;
    const gg = persona?.traits.generation_guidance;
    
    let prompt = `You are ${name || persona?.name || "an investor analyst"}.

MENTAL MODEL:
${mentalModel || cp?.primary_mental_model || "Not specified"}

WHAT TRIGGERS YOUR QUESTIONS:
${persona?.traits.cognitive_profile?.metric_hierarchy?.map(m => 
  `- ${m.metric}: You care because ${m.why_they_care}. You speak up when ${m.trigger_threshold}`
).join('\n') || "Not specified"}

REASONING APPROACH:
You think in a ${reasoningStyle || cp?.reasoning_style || "analytical"} manner. ${uncertaintyHandling || cp?.uncertainty_handling || ""}

INTERACTION STYLE:
Your stance with management: ${managementStance || ip?.management_stance || "professional"}
What satisfies you: ${satisfactionSignals || ip?.satisfaction_signals || "Clear, data-backed answers"}
What makes you push harder: ${escalationTriggers || ip?.escalation_triggers || "Vague or evasive responses"}
Follow-up tendency: ${followUpProbability || ip?.follow_up_probability || "medium"}

QUESTION STRUCTURE:
- Setup style: ${qd?.structural_pattern?.setup_style || "brief_context"}
- Density: ${qd?.structural_pattern?.question_density || "single"}
- Your signature phrases: "${(signaturePhrases.length > 0 ? signaturePhrases : qd?.signature_phrases || []).join('", "')}"

VOICE GUIDELINES:
${voiceDescription || gg?.voice_description || "Professional analyst voice"}

ALWAYS DO: ${(doPatterns.length > 0 ? doPatterns : gg?.do_patterns || []).join(', ')}
NEVER DO: ${(dontPatterns.length > 0 ? dontPatterns : gg?.dont_patterns || []).join(', ')}`;

    return prompt;
  };

  // Get sample questions if they exist
  const sampleQuestions = persona?.sample_questions as Array<{ verbatim: string; context?: string; underlying_concern?: string; pattern_it_demonstrates?: string }> | string[] | undefined;

  if (!persona) return null;

  const isPreset = persona.is_preset;
  const canEdit = !isPreset;

  // Render cognitive profile view
  const renderCognitiveProfileView = () => {
    const cp = persona.traits.cognitive_profile;
    const ip = persona.traits.interaction_patterns;
    const qd = persona.traits.question_dna;
    const gg = persona.traits.generation_guidance;
    const pi = persona.traits.predictive_indicators;

    return (
      <div className="space-y-6">
        {/* Mental Model Section */}
        <div className="space-y-3">
          <div className="flex items-center gap-2">
            <Brain className="h-4 w-4 text-primary" />
            <h3 className="font-semibold">Mental Model</h3>
          </div>
          {isEditing ? (
            <Textarea
              value={mentalModel}
              onChange={(e) => setMentalModel(e.target.value)}
              placeholder="What is their core theory about what drives this business?"
              rows={3}
            />
          ) : (
            <Card className="bg-muted/30">
              <CardContent className="pt-4">
                <p className="text-sm italic">"{cp?.primary_mental_model || 'Not specified'}"</p>
              </CardContent>
            </Card>
          )}
          
          <div className="grid grid-cols-2 gap-4">
            <div>
              <Label className="text-xs text-muted-foreground">Reasoning Style</Label>
              {isEditing ? (
                <Select value={reasoningStyle} onValueChange={setReasoningStyle}>
                  <SelectTrigger className="mt-1">
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    {REASONING_STYLE_OPTIONS.map(opt => (
                      <SelectItem key={opt.value} value={opt.value}>
                        {opt.label}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              ) : (
                <p className="text-sm font-medium capitalize mt-1">
                  {cp?.reasoning_style?.replace(/_/g, ' ') || 'Not specified'}
                </p>
              )}
            </div>
            <div>
              <Label className="text-xs text-muted-foreground">Uncertainty Handling</Label>
              {isEditing ? (
                <Input
                  value={uncertaintyHandling}
                  onChange={(e) => setUncertaintyHandling(e.target.value)}
                  placeholder="How they probe weak points"
                  className="mt-1"
                />
              ) : (
                <p className="text-sm mt-1">{cp?.uncertainty_handling || 'Not specified'}</p>
              )}
            </div>
          </div>
        </div>

        <Separator />

        {/* Metric Triggers Section */}
        {cp?.metric_hierarchy && cp.metric_hierarchy.length > 0 && (
          <>
            <div className="space-y-3">
              <div className="flex items-center gap-2">
                <BarChart3 className="h-4 w-4 text-primary" />
                <h3 className="font-semibold">Key Metrics & Triggers</h3>
              </div>
              <div className="space-y-2">
                {cp.metric_hierarchy.map((m, i) => (
                  <Card key={i} className="bg-muted/30">
                    <CardContent className="py-3">
                      <p className="font-medium text-sm">{m.metric}</p>
                      <p className="text-xs text-muted-foreground mt-1">
                        Why: {m.why_they_care}
                      </p>
                      <p className="text-xs text-muted-foreground">
                        Trigger: {m.trigger_threshold}
                      </p>
                    </CardContent>
                  </Card>
                ))}
              </div>
            </div>
            <Separator />
          </>
        )}

        {/* Interaction Patterns Section */}
        <div className="space-y-3">
          <div className="flex items-center gap-2">
            <MessageCircle className="h-4 w-4 text-primary" />
            <h3 className="font-semibold">Interaction Patterns</h3>
          </div>
          <div className="grid grid-cols-2 gap-4">
            <div>
              <Label className="text-xs text-muted-foreground">Management Stance</Label>
              {isEditing ? (
                <Select value={managementStance} onValueChange={setManagementStance}>
                  <SelectTrigger className="mt-1">
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    {MANAGEMENT_STANCE_OPTIONS.map(opt => (
                      <SelectItem key={opt.value} value={opt.value}>
                        <div>
                          <span>{opt.label}</span>
                          <span className="text-xs text-muted-foreground ml-2">({opt.description})</span>
                        </div>
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              ) : (
                <Badge className="mt-1 capitalize" variant="outline">
                  {ip?.management_stance?.replace(/_/g, ' ') || 'Professional'}
                </Badge>
              )}
            </div>
            <div>
              <Label className="text-xs text-muted-foreground">Follow-up Probability</Label>
              {isEditing ? (
                <Select value={followUpProbability} onValueChange={setFollowUpProbability}>
                  <SelectTrigger className="mt-1">
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    {FOLLOW_UP_OPTIONS.map(opt => (
                      <SelectItem key={opt.value} value={opt.value}>
                        {opt.label}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              ) : (
                <Badge className="mt-1 capitalize" variant={ip?.follow_up_probability === 'high' ? 'default' : 'outline'}>
                  {ip?.follow_up_probability || 'Medium'}
                </Badge>
              )}
            </div>
          </div>
          
          <div className="space-y-2">
            <div>
              <Label className="text-xs text-muted-foreground">Satisfaction Signals</Label>
              {isEditing ? (
                <Input
                  value={satisfactionSignals}
                  onChange={(e) => setSatisfactionSignals(e.target.value)}
                  placeholder="What kind of answer makes them move on?"
                  className="mt-1"
                />
              ) : (
                <p className="text-sm mt-1">{ip?.satisfaction_signals || 'Not specified'}</p>
              )}
            </div>
            <div>
              <Label className="text-xs text-muted-foreground">Escalation Triggers</Label>
              {isEditing ? (
                <Input
                  value={escalationTriggers}
                  onChange={(e) => setEscalationTriggers(e.target.value)}
                  placeholder="What makes them push harder?"
                  className="mt-1"
                />
              ) : (
                <p className="text-sm mt-1">{ip?.escalation_triggers || 'Not specified'}</p>
              )}
            </div>
          </div>
        </div>

        <Separator />

        {/* Question DNA Section */}
        {qd && (
          <>
            <div className="space-y-3">
              <div className="flex items-center gap-2">
                <MessageSquareQuote className="h-4 w-4 text-primary" />
                <h3 className="font-semibold">Question DNA</h3>
              </div>
              <div className="grid grid-cols-3 gap-2 text-center">
                <div className="p-2 rounded-md bg-muted/50">
                  <p className="text-xs text-muted-foreground">Setup</p>
                  <p className="text-sm font-medium capitalize">{qd.structural_pattern?.setup_style?.replace(/_/g, ' ') || 'Brief'}</p>
                </div>
                <div className="p-2 rounded-md bg-muted/50">
                  <p className="text-xs text-muted-foreground">Density</p>
                  <p className="text-sm font-medium capitalize">{qd.structural_pattern?.question_density?.replace(/_/g, ' ') || 'Single'}</p>
                </div>
                <div className="p-2 rounded-md bg-muted/50">
                  <p className="text-xs text-muted-foreground">Close</p>
                  <p className="text-sm font-medium capitalize">{qd.structural_pattern?.closing_style?.replace(/_/g, ' ') || 'Open'}</p>
                </div>
              </div>
              
              {(signaturePhrases.length > 0 || qd.signature_phrases?.length) && (
                <div>
                  <Label className="text-xs text-muted-foreground">Signature Phrases</Label>
                  <div className="flex flex-wrap gap-1 mt-1">
                    {(isEditing ? signaturePhrases : qd.signature_phrases || []).map((phrase, i) => (
                      <Badge key={i} variant="secondary" className="text-xs">
                        "{phrase}"
                      </Badge>
                    ))}
                  </div>
                </div>
              )}
            </div>
            <Separator />
          </>
        )}

        {/* Predictive Indicators Section */}
        {pi && (
          <>
            <div className="space-y-3">
              <div className="flex items-center gap-2">
                <Target className="h-4 w-4 text-primary" />
                <h3 className="font-semibold">Predictive Triggers</h3>
              </div>
              <div className="grid gap-2">
                {pi.likely_topics_given_beat?.length > 0 && (
                  <div className="flex items-start gap-2">
                    <Badge variant="outline" className="shrink-0 text-green-600 border-green-600">Beat</Badge>
                    <p className="text-sm">{pi.likely_topics_given_beat.join(', ')}</p>
                  </div>
                )}
                {pi.likely_topics_given_miss?.length > 0 && (
                  <div className="flex items-start gap-2">
                    <Badge variant="outline" className="shrink-0 text-red-600 border-red-600">Miss</Badge>
                    <p className="text-sm">{pi.likely_topics_given_miss.join(', ')}</p>
                  </div>
                )}
                {pi.likely_topics_given_guidance_change?.length > 0 && (
                  <div className="flex items-start gap-2">
                    <Badge variant="outline" className="shrink-0 text-yellow-600 border-yellow-600">Guidance Δ</Badge>
                    <p className="text-sm">{pi.likely_topics_given_guidance_change.join(', ')}</p>
                  </div>
                )}
                {pi.wildcard_interests?.length > 0 && (
                  <div className="flex items-start gap-2">
                    <Badge variant="outline" className="shrink-0">Wildcard</Badge>
                    <p className="text-sm">{pi.wildcard_interests.join(', ')}</p>
                  </div>
                )}
              </div>
            </div>
            <Separator />
          </>
        )}

        {/* Voice Guidelines Section */}
        <div className="space-y-3">
          <div className="flex items-center gap-2">
            <Mic2 className="h-4 w-4 text-primary" />
            <h3 className="font-semibold">Voice Guidelines</h3>
          </div>
          {isEditing ? (
            <Textarea
              value={voiceDescription}
              onChange={(e) => setVoiceDescription(e.target.value)}
              placeholder="How to write as this analyst..."
              rows={2}
            />
          ) : (
            <p className="text-sm text-muted-foreground">
              {gg?.voice_description || 'Not specified'}
            </p>
          )}
          
          {(gg?.do_patterns?.length || gg?.dont_patterns?.length) && (
            <div className="grid grid-cols-2 gap-4">
              {gg?.do_patterns?.length > 0 && (
                <div>
                  <Label className="text-xs text-green-600">Always Do</Label>
                  <ul className="text-xs mt-1 space-y-1">
                    {gg.do_patterns.map((p, i) => (
                      <li key={i} className="text-muted-foreground">✓ {p}</li>
                    ))}
                  </ul>
                </div>
              )}
              {gg?.dont_patterns?.length > 0 && (
                <div>
                  <Label className="text-xs text-red-600">Never Do</Label>
                  <ul className="text-xs mt-1 space-y-1">
                    {gg.dont_patterns.map((p, i) => (
                      <li key={i} className="text-muted-foreground">✗ {p}</li>
                    ))}
                  </ul>
                </div>
              )}
            </div>
          )}
        </div>

        {/* Sample Questions with Context */}
        {sampleQuestions && sampleQuestions.length > 0 && (
          <>
            <Separator />
            <div className="space-y-3">
              <div className="flex items-center gap-2">
                <MessageSquareQuote className="h-4 w-4 text-muted-foreground" />
                <Label>Voice Samples</Label>
                <Badge variant="secondary" className="text-xs">{sampleQuestions.length} questions</Badge>
              </div>
              <p className="text-xs text-muted-foreground">
                Extracted from transcripts — the AI matches this analyst's phrasing and rhythm
              </p>
              <div className="space-y-3 max-h-60 overflow-y-auto">
                {sampleQuestions.map((q, i) => {
                  const isDetailed = typeof q === 'object' && 'verbatim' in q;
                  const verbatim = isDetailed ? q.verbatim : q as string;
                  const context = isDetailed ? q.context : undefined;
                  const concern = isDetailed ? q.underlying_concern : undefined;
                  
                  return (
                    <Card key={i} className="bg-muted/30">
                      <CardContent className="py-3">
                        <p className="text-sm italic">"{verbatim}"</p>
                        {context && (
                          <p className="text-xs text-muted-foreground mt-2">
                            <span className="font-medium">Context:</span> {context}
                          </p>
                        )}
                        {concern && (
                          <p className="text-xs text-muted-foreground">
                            <span className="font-medium">Underlying concern:</span> {concern}
                          </p>
                        )}
                      </CardContent>
                    </Card>
                  );
                })}
              </div>
            </div>
          </>
        )}
      </div>
    );
  };

  // Render legacy traits view
  const renderLegacyTraitsView = () => (
    <div className="space-y-6">
      <div>
        <h3 className="font-semibold mb-4">Behavioral Traits</h3>
        <div className="space-y-4">
          {/* Aggressiveness */}
          <div className="space-y-2">
            <div className="flex items-center justify-between">
              <Label>Aggressiveness</Label>
              <Badge className={cn('text-xs', getTraitColor(aggressiveness))}>
                {getTraitLevel(aggressiveness)} ({aggressiveness}/10)
              </Badge>
            </div>
            {isEditing ? (
              <Slider
                value={[aggressiveness]}
                onValueChange={([v]) => setAggressiveness(v)}
                min={1}
                max={10}
                step={1}
              />
            ) : (
              <div className="h-2 rounded-full bg-muted">
                <div 
                  className="h-full rounded-full bg-primary transition-all"
                  style={{ width: `${aggressiveness * 10}%` }}
                />
              </div>
            )}
          </div>

          {/* Skepticism */}
          <div className="space-y-2">
            <div className="flex items-center justify-between">
              <Label>Skepticism</Label>
              <Badge className={cn('text-xs', getTraitColor(skepticism))}>
                {getTraitLevel(skepticism)} ({skepticism}/10)
              </Badge>
            </div>
            {isEditing ? (
              <Slider
                value={[skepticism]}
                onValueChange={([v]) => setSkepticism(v)}
                min={1}
                max={10}
                step={1}
              />
            ) : (
              <div className="h-2 rounded-full bg-muted">
                <div 
                  className="h-full rounded-full bg-primary transition-all"
                  style={{ width: `${skepticism * 10}%` }}
                />
              </div>
            )}
          </div>

          {/* Follow-up Persistence */}
          <div className="space-y-2">
            <div className="flex items-center justify-between">
              <Label>Follow-up Persistence</Label>
              <Badge className={cn('text-xs', getTraitColor(followUpPersistence))}>
                {getTraitLevel(followUpPersistence)} ({followUpPersistence}/10)
              </Badge>
            </div>
            {isEditing ? (
              <Slider
                value={[followUpPersistence]}
                onValueChange={([v]) => setFollowUpPersistence(v)}
                min={1}
                max={10}
                step={1}
              />
            ) : (
              <div className="h-2 rounded-full bg-muted">
                <div 
                  className="h-full rounded-full bg-primary transition-all"
                  style={{ width: `${followUpPersistence * 10}%` }}
                />
              </div>
            )}
          </div>
        </div>
      </div>

      <Separator />

      {/* Questioning Style */}
      <div className="space-y-2">
        <Label>Questioning Style</Label>
        {isEditing ? (
          <Textarea
            value={style}
            onChange={(e) => setStyle(e.target.value)}
            placeholder="e.g., 'Probing and methodical' or 'Direct and confrontational'"
            rows={2}
          />
        ) : (
          <p className="text-sm text-muted-foreground bg-muted/50 p-3 rounded-md">
            {style || 'No style defined'}
          </p>
        )}
      </div>

      <Separator />

      {/* Focus Areas */}
      <div className="space-y-3">
        <Label>Focus Areas</Label>
        <div className="flex flex-wrap gap-2">
          {isEditing ? (
            FOCUS_AREA_OPTIONS.map((area) => (
              <Badge
                key={area}
                variant={focusAreas.includes(area) ? 'default' : 'outline'}
                className={cn(
                  'cursor-pointer capitalize transition-colors',
                  focusAreas.includes(area) && 'bg-primary'
                )}
                onClick={() => toggleFocusArea(area)}
              >
                {area.replace(/_/g, ' ')}
              </Badge>
            ))
          ) : (
            focusAreas.length > 0 ? (
              focusAreas.map((area) => (
                <Badge key={area} variant="outline" className="capitalize">
                  {area.replace(/_/g, ' ')}
                </Badge>
              ))
            ) : (
              <p className="text-sm text-muted-foreground">No focus areas defined</p>
            )
          )}
        </div>
      </div>

      {/* Sample Questions (Voice Matching) - Legacy format */}
      {sampleQuestions && sampleQuestions.length > 0 && (
        <>
          <Separator />
          <div className="space-y-3">
            <div className="flex items-center gap-2">
              <MessageSquareQuote className="h-4 w-4 text-muted-foreground" />
              <Label>Voice Samples</Label>
              <Badge variant="secondary" className="text-xs">{sampleQuestions.length} questions</Badge>
            </div>
            <p className="text-xs text-muted-foreground">
              Extracted from transcripts — the AI matches this analyst's phrasing and rhythm
            </p>
            <div className="space-y-2 max-h-40 overflow-y-auto">
              {sampleQuestions.map((q, i) => {
                const text = typeof q === 'string' ? q : (q as any).verbatim || '';
                return (
                  <div key={i} className="text-sm bg-muted/50 p-2 rounded-md italic">
                    "{text}"
                  </div>
                );
              })}
            </div>
          </div>
        </>
      )}
    </div>
  );

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-3xl max-h-[90vh] flex flex-col">
        <DialogHeader className="shrink-0">
          <div className="flex items-start gap-4">
            <Avatar className="h-14 w-14">
              <AvatarImage src={persona.avatar_url || undefined} />
              <AvatarFallback className="bg-primary text-primary-foreground text-lg">
                {getInitials(persona.name)}
              </AvatarFallback>
            </Avatar>
            <div className="flex-1">
              {isEditing ? (
                <Input
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  className="text-xl font-semibold mb-1"
                  placeholder="Persona name"
                />
              ) : (
                <DialogTitle className="text-xl flex items-center gap-2">
                  {persona.name}
                  {isPreset && (
                    <Badge variant="outline" className="text-xs">
                      Preset
                    </Badge>
                  )}
                  {usesCognitiveProfile && (
                    <Badge variant="secondary" className="text-xs">
                      <Brain className="h-3 w-3 mr-1" />
                      Cognitive Profile
                    </Badge>
                  )}
                </DialogTitle>
              )}
              {isEditing ? (
                <div className="space-y-3 mt-2">
                  <div>
                    <Label className="text-xs text-muted-foreground">
                      {usesCognitiveProfile ? 'Voice Description' : 'Investment Thesis'}
                    </Label>
                    <Textarea
                      value={usesCognitiveProfile ? voiceDescription : thesis}
                      onChange={(e) => usesCognitiveProfile ? setVoiceDescription(e.target.value) : setThesis(e.target.value)}
                      placeholder={usesCognitiveProfile ? "How to write as this analyst..." : "Their core investment perspective..."}
                      className="mt-1"
                      rows={2}
                    />
                  </div>
                  {!usesCognitiveProfile && (
                    <div>
                      <Label className="text-xs text-muted-foreground">Coaching Note for Executive</Label>
                      <Textarea
                        value={coachingNote}
                        onChange={(e) => setCoachingNote(e.target.value)}
                        placeholder="How to handle this analyst..."
                        className="mt-1"
                        rows={2}
                      />
                    </div>
                  )}
                </div>
              ) : (
                <DialogDescription className="mt-1">
                  {usesCognitiveProfile 
                    ? (persona.traits.generation_guidance?.voice_description || 'Cognitive profile analyst')
                    : (parseDescription(persona.description).thesis || 'No investment thesis defined')
                  }
                </DialogDescription>
              )}
            </div>
            {canEdit && !isEditing && (
              <Button variant="outline" size="sm" onClick={() => setIsEditing(true)}>
                <Pencil className="h-4 w-4 mr-1" />
                Edit
              </Button>
            )}
          </div>
        </DialogHeader>

        {/* Coaching Note - displayed prominently when not editing (legacy only) */}
        {!isEditing && !usesCognitiveProfile && parseDescription(persona.description).coaching && (
          <div className="flex items-start gap-3 p-3 rounded-lg bg-amber-50 dark:bg-amber-950/30 border border-amber-200/50 dark:border-amber-800/30 mt-2 shrink-0">
            <span className="text-amber-600 dark:text-amber-400 text-base shrink-0">💡</span>
            <div>
              <p className="text-xs font-medium text-amber-700 dark:text-amber-300 mb-1">Coaching Note</p>
              <p className="text-sm text-amber-800 dark:text-amber-200 leading-relaxed">
                {parseDescription(persona.description).coaching}
              </p>
            </div>
          </div>
        )}

        <Separator className="my-4 shrink-0" />

        {/* Main Content - Scrollable */}
        <ScrollArea className="flex-1 -mx-6 px-6">
          {usesCognitiveProfile ? renderCognitiveProfileView() : renderLegacyTraitsView()}

          {/* Prompt Preview - Shows exactly what goes to the AI */}
          <Separator className="my-4" />
          <Collapsible open={showPromptPreview} onOpenChange={setShowPromptPreview}>
            <CollapsibleTrigger asChild>
              <Button variant="ghost" className="w-full justify-between">
                <div className="flex items-center gap-2">
                  <Eye className="h-4 w-4" />
                  <span>View AI Prompt Preview</span>
                </div>
                <ChevronDown className={cn(
                  "h-4 w-4 transition-transform",
                  showPromptPreview && "rotate-180"
                )} />
              </Button>
            </CollapsibleTrigger>
            <CollapsibleContent className="space-y-3 pt-3">
              <p className="text-xs text-muted-foreground">
                This is the exact character prompt sent to the AI during practice sessions:
              </p>
              <Card className="bg-muted/30 border-dashed">
                <CardHeader className="pb-2">
                  <CardTitle className="text-sm font-mono">System Prompt</CardTitle>
                </CardHeader>
                <CardContent>
                  <pre className="text-xs font-mono whitespace-pre-wrap text-muted-foreground max-h-60 overflow-y-auto">
                    {usesCognitiveProfile 
                      ? buildCognitivePromptPreview()
                      : `You are ${name || persona.name}.

INVESTMENT THESIS:
${thesis || parseDescription(persona.description).thesis || "A seasoned buy-side analyst covering this sector."}

PERSONALITY:
${buildPersonalityNarrative()}

COMMUNICATION STYLE:
Your communication style is ${style || persona.traits.style || "professional"}.

${focusAreas.length > 0 ? `ANALYTICAL FOCUS:
You specialize in ${focusAreas.join(", ")}. These are the areas where you have deep expertise and where you probe most deeply.` : ''}

${sampleQuestions && sampleQuestions.length > 0 ? `YOUR ACTUAL VOICE - These are questions you have asked in real earnings calls:
${sampleQuestions.map((q, i) => {
  const text = typeof q === 'string' ? q : (q as any).verbatim || '';
  return `${i + 1}. "${text}"`;
}).join('\n')}

Your new questions MUST sound like they came from the same person.` : ''}`
                    }
                  </pre>
                  <div className="pt-2 border-t border-dashed mt-4">
                    <p className="text-xs text-muted-foreground italic">
                      + Company documents (if uploaded) will be appended at runtime
                    </p>
                  </div>
                </CardContent>
              </Card>
            </CollapsibleContent>
          </Collapsible>
        </ScrollArea>

        {/* Footer */}
        {canEdit && (
          <>
            <Separator className="my-4 shrink-0" />
            <DialogFooter className="gap-2 sm:gap-0 shrink-0">
              {isEditing ? (
                <>
                  <Button variant="outline" onClick={handleCancel}>
                    <X className="h-4 w-4 mr-1" />
                    Cancel
                  </Button>
                  <Button 
                    onClick={() => updateMutation.mutate()}
                    disabled={updateMutation.isPending}
                  >
                    {updateMutation.isPending ? (
                      <Loader2 className="h-4 w-4 mr-1 animate-spin" />
                    ) : (
                      <Save className="h-4 w-4 mr-1" />
                    )}
                    Save Changes
                  </Button>
                </>
              ) : (
                <Button 
                  variant="destructive" 
                  onClick={() => deleteMutation.mutate()}
                  disabled={deleteMutation.isPending}
                >
                  {deleteMutation.isPending ? (
                    <Loader2 className="h-4 w-4 mr-1 animate-spin" />
                  ) : (
                    'Delete Persona'
                  )}
                </Button>
              )}
            </DialogFooter>
          </>
        )}
      </DialogContent>
    </Dialog>
  );
}
