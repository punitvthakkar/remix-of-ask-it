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
import { supabase } from '@/integrations/supabase/client';
import { useAuth } from '@/contexts/AuthContext';
import { Persona, PersonaTraits } from '@/types/database';
import { toast } from 'sonner';
import { cn } from '@/lib/utils';
import { Loader2, Pencil, Save, X, ChevronDown, Eye, MessageSquareQuote } from 'lucide-react';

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
  
  // Form state
  const [name, setName] = useState('');
  const [thesis, setThesis] = useState('');
  const [coachingNote, setCoachingNote] = useState('');
  const [aggressiveness, setAggressiveness] = useState(5);
  const [skepticism, setSkepticism] = useState(5);
  const [followUpPersistence, setFollowUpPersistence] = useState(5);
  const [style, setStyle] = useState('');
  const [focusAreas, setFocusAreas] = useState<string[]>([]);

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

  // Reset form when persona changes
  useEffect(() => {
    if (persona) {
      setName(persona.name);
      const parsed = parseDescription(persona.description);
      setThesis(parsed.thesis);
      setCoachingNote(parsed.coaching);
      setAggressiveness(persona.traits.aggressiveness);
      setSkepticism(persona.traits.skepticism);
      setFollowUpPersistence(persona.traits.follow_up_persistence);
      setStyle(persona.traits.style || '');
      setFocusAreas(persona.traits.focus_areas || []);
      setIsEditing(false);
    }
  }, [persona]);

  const updateMutation = useMutation({
    mutationFn: async () => {
      if (!persona) throw new Error('No persona selected');
      
      const updatedTraits = {
        aggressiveness,
        skepticism,
        follow_up_persistence: followUpPersistence,
        style,
        focus_areas: focusAreas,
      };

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
      setAggressiveness(persona.traits.aggressiveness);
      setSkepticism(persona.traits.skepticism);
      setFollowUpPersistence(persona.traits.follow_up_persistence);
      setStyle(persona.traits.style || '');
      setFocusAreas(persona.traits.focus_areas || []);
    }
    setIsEditing(false);
  };

  // Build the personality narrative (same logic as the edge function)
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

  // Get sample questions if they exist
  const sampleQuestions = (persona as any)?.sample_questions as string[] | undefined;

  if (!persona) return null;

  const isPreset = persona.is_preset;
  const canEdit = !isPreset;

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-3xl max-h-[90vh] overflow-y-auto">
        <DialogHeader>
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
                </DialogTitle>
              )}
              {isEditing ? (
                <div className="space-y-3 mt-2">
                  <div>
                    <Label className="text-xs text-muted-foreground">Investment Thesis</Label>
                    <Textarea
                      value={thesis}
                      onChange={(e) => setThesis(e.target.value)}
                      placeholder="Their core investment perspective..."
                      className="mt-1"
                      rows={2}
                    />
                  </div>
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
                </div>
              ) : (
                <DialogDescription className="mt-1">
                  {parseDescription(persona.description).thesis || 'No investment thesis defined'}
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

        {/* Coaching Note - displayed prominently when not editing */}
        {!isEditing && parseDescription(persona.description).coaching && (
          <div className="flex items-start gap-3 p-3 rounded-lg bg-amber-50 dark:bg-amber-950/30 border border-amber-200/50 dark:border-amber-800/30 mt-2">
            <span className="text-amber-600 dark:text-amber-400 text-base shrink-0">💡</span>
            <div>
              <p className="text-xs font-medium text-amber-700 dark:text-amber-300 mb-1">Coaching Note</p>
              <p className="text-sm text-amber-800 dark:text-amber-200 leading-relaxed">
                {parseDescription(persona.description).coaching}
              </p>
            </div>
          </div>
        )}

        <Separator className="my-4" />

        {/* Behavioral Traits */}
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

          {/* Sample Questions (Voice Matching) */}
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
                  {sampleQuestions.map((q, i) => (
                    <div key={i} className="text-sm bg-muted/50 p-2 rounded-md italic">
                      "{q}"
                    </div>
                  ))}
                </div>
              </div>
            </>
          )}

          {/* Prompt Preview - Shows exactly what goes to the AI */}
          <Separator />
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
                <CardContent className="space-y-4">
                  <div>
                    <p className="text-xs font-semibold text-muted-foreground mb-1">IDENTITY</p>
                    <p className="text-sm font-mono whitespace-pre-wrap">
                      You are {name || persona.name}.
                    </p>
                  </div>
                  
                  <div>
                    <p className="text-xs font-semibold text-muted-foreground mb-1">INVESTMENT THESIS</p>
                    <p className="text-sm font-mono whitespace-pre-wrap">
                      {thesis || parseDescription(persona.description).thesis || "A seasoned buy-side analyst covering this sector."}
                    </p>
                  </div>
                  
                  <div>
                    <p className="text-xs font-semibold text-muted-foreground mb-1">PERSONALITY</p>
                    <p className="text-sm font-mono whitespace-pre-wrap">
                      {buildPersonalityNarrative()}
                    </p>
                  </div>
                  
                  <div>
                    <p className="text-xs font-semibold text-muted-foreground mb-1">COMMUNICATION STYLE</p>
                    <p className="text-sm font-mono whitespace-pre-wrap">
                      Your communication style is {style || persona.traits.style || "professional"}.
                    </p>
                  </div>
                  
                  {focusAreas.length > 0 && (
                    <div>
                      <p className="text-xs font-semibold text-muted-foreground mb-1">ANALYTICAL FOCUS</p>
                      <p className="text-sm font-mono whitespace-pre-wrap">
                        You specialize in {focusAreas.join(", ")}. These are the areas where you have deep expertise and where you probe most deeply.
                      </p>
                    </div>
                  )}
                  
                  {sampleQuestions && sampleQuestions.length > 0 && (
                    <div>
                      <p className="text-xs font-semibold text-muted-foreground mb-1">VOICE MATCHING</p>
                      <p className="text-sm font-mono whitespace-pre-wrap">
                        YOUR ACTUAL VOICE - These are questions you have asked in real earnings calls:{'\n'}
                        {sampleQuestions.map((q, i) => `${i + 1}. "${q}"`).join('\n')}
                        {'\n\n'}Your new questions MUST sound like they came from the same person.
                      </p>
                    </div>
                  )}
                  
                  <div className="pt-2 border-t border-dashed">
                    <p className="text-xs text-muted-foreground italic">
                      + Company documents (if uploaded) will be appended at runtime
                    </p>
                  </div>
                </CardContent>
              </Card>
            </CollapsibleContent>
          </Collapsible>
        </div>

        {/* Footer */}
        {canEdit && (
          <>
            <Separator className="my-4" />
            <DialogFooter className="gap-2 sm:gap-0">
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
