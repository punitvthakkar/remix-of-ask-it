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
import { supabase } from '@/integrations/supabase/client';
import { useAuth } from '@/contexts/AuthContext';
import { Persona, PersonaTraits } from '@/types/database';
import { toast } from 'sonner';
import { cn } from '@/lib/utils';
import { Loader2, Pencil, Save, X } from 'lucide-react';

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
  
  // Form state
  const [name, setName] = useState('');
  const [description, setDescription] = useState('');
  const [aggressiveness, setAggressiveness] = useState(5);
  const [skepticism, setSkepticism] = useState(5);
  const [followUpPersistence, setFollowUpPersistence] = useState(5);
  const [style, setStyle] = useState('');
  const [focusAreas, setFocusAreas] = useState<string[]>([]);

  // Reset form when persona changes
  useEffect(() => {
    if (persona) {
      setName(persona.name);
      setDescription(persona.description || '');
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
          description,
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
      setDescription(persona.description || '');
      setAggressiveness(persona.traits.aggressiveness);
      setSkepticism(persona.traits.skepticism);
      setFollowUpPersistence(persona.traits.follow_up_persistence);
      setStyle(persona.traits.style || '');
      setFocusAreas(persona.traits.focus_areas || []);
    }
    setIsEditing(false);
  };

  if (!persona) return null;

  const isPreset = persona.is_preset;
  const canEdit = !isPreset;

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-2xl max-h-[90vh] overflow-y-auto">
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
                <Textarea
                  value={description}
                  onChange={(e) => setDescription(e.target.value)}
                  placeholder="Description..."
                  className="mt-2"
                  rows={2}
                />
              ) : (
                <DialogDescription className="mt-1">
                  {persona.description || 'No description available'}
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
                placeholder="Describe questioning style..."
                rows={3}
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
