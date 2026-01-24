import { Card, CardContent, CardHeader } from '@/components/ui/card';
import { Avatar, AvatarFallback, AvatarImage } from '@/components/ui/avatar';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu';
import { Persona } from '@/types/database';
import { cn } from '@/lib/utils';
import { MoreVertical, FileText, Pencil, Trash2 } from 'lucide-react';

interface PersonaCardProps {
  persona: Persona;
  onClick?: () => void;
  selected?: boolean;
  compact?: boolean;
  onUpdateFromTranscript?: () => void;
}

export function PersonaCard({ persona, onClick, selected, compact, onUpdateFromTranscript }: PersonaCardProps) {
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

  if (compact) {
    return (
      <Card
        className={cn(
          'cursor-pointer transition-all hover:shadow-md',
          selected && 'border-primary ring-2 ring-primary ring-offset-2',
          onClick && 'hover:border-primary'
        )}
        onClick={onClick}
      >
        <CardContent className="p-4">
          <div className="flex items-center gap-3">
            <Avatar className="h-10 w-10">
              <AvatarImage src={persona.avatar_url || undefined} />
              <AvatarFallback className="bg-primary text-primary-foreground text-sm">
                {getInitials(persona.name)}
              </AvatarFallback>
            </Avatar>
            <div className="flex-1 min-w-0">
              <div className="flex items-center gap-2">
                <h3 className="font-medium truncate text-sm">{persona.name}</h3>
                {persona.is_preset && (
                  <Badge variant="outline" className="text-xs">
                    Preset
                  </Badge>
                )}
              </div>
              <p className="text-xs text-muted-foreground truncate">
                {persona.traits.style}
              </p>
            </div>
          </div>
        </CardContent>
      </Card>
    );
  }

  // Parse description into thesis and coaching note (separated by "..")
  const parseDescription = (desc: string | null | undefined) => {
    if (!desc) return { thesis: null, coaching: null };
    const parts = desc.split('..');
    if (parts.length >= 2) {
      return {
        thesis: parts[0].trim(),
        coaching: parts.slice(1).join('..').trim()
      };
    }
    return { thesis: desc, coaching: null };
  };

  const { thesis, coaching } = parseDescription(persona.description);

  return (
    <Card
      className={cn(
        'transition-all hover:shadow-md',
        selected && 'border-primary ring-2 ring-primary ring-offset-2',
        onClick && 'cursor-pointer hover:border-primary'
      )}
      onClick={onClick}
    >
      <CardHeader className="pb-3">
        <div className="flex items-start gap-4">
          <Avatar className="h-12 w-12">
            <AvatarImage src={persona.avatar_url || undefined} />
            <AvatarFallback className="bg-primary text-primary-foreground">
              {getInitials(persona.name)}
            </AvatarFallback>
          </Avatar>
          <div className="flex-1 min-w-0">
            <div className="flex items-center gap-2">
              <h3 className="font-semibold truncate">{persona.name}</h3>
              {persona.is_preset && (
                <Badge variant="outline" className="text-xs">
                  Preset
                </Badge>
              )}
            </div>
            {thesis && (
              <p className="text-sm text-muted-foreground mt-1 line-clamp-2">
                {thesis}
              </p>
            )}
          </div>
          {!persona.is_preset && onUpdateFromTranscript && (
            <DropdownMenu>
              <DropdownMenuTrigger asChild onClick={(e) => e.stopPropagation()}>
                <Button variant="ghost" size="icon" className="h-8 w-8">
                  <MoreVertical className="h-4 w-4" />
                </Button>
              </DropdownMenuTrigger>
              <DropdownMenuContent align="end">
                <DropdownMenuItem onClick={(e) => {
                  e.stopPropagation();
                  onUpdateFromTranscript();
                }}>
                  <FileText className="mr-2 h-4 w-4" />
                  Update from Transcript
                </DropdownMenuItem>
                <DropdownMenuItem>
                  <Pencil className="mr-2 h-4 w-4" />
                  Edit
                </DropdownMenuItem>
                <DropdownMenuItem className="text-destructive">
                  <Trash2 className="mr-2 h-4 w-4" />
                  Delete
                </DropdownMenuItem>
              </DropdownMenuContent>
            </DropdownMenu>
          )}
        </div>
      </CardHeader>
      {coaching && (
        <div className="px-6 pb-3">
          <div className="flex items-start gap-2 p-2.5 rounded-md bg-amber-50 dark:bg-amber-950/30 border border-amber-200/50 dark:border-amber-800/30">
            <span className="text-amber-600 dark:text-amber-400 text-sm shrink-0">💡</span>
            <p className="text-xs text-amber-800 dark:text-amber-200 leading-relaxed">
              {coaching}
            </p>
          </div>
        </div>
      )}
      <CardContent>
        <div className="flex flex-wrap gap-2">
          <Badge
            variant="secondary"
            className={cn('text-xs', getTraitColor(persona.traits.aggressiveness))}
          >
            Aggression: {getTraitLevel(persona.traits.aggressiveness)}
          </Badge>
          <Badge
            variant="secondary"
            className={cn('text-xs', getTraitColor(persona.traits.skepticism))}
          >
            Skepticism: {getTraitLevel(persona.traits.skepticism)}
          </Badge>
        </div>
        {persona.traits.focus_areas && persona.traits.focus_areas.length > 0 && (
          <div className="mt-3 flex flex-wrap gap-1">
            {persona.traits.focus_areas.slice(0, 3).map((area) => (
              <Badge key={area} variant="outline" className="text-xs capitalize">
                {area.replace(/_/g, ' ')}
              </Badge>
            ))}
            {persona.traits.focus_areas.length > 3 && (
              <Badge variant="outline" className="text-xs">
                +{persona.traits.focus_areas.length - 3} more
              </Badge>
            )}
          </div>
        )}
      </CardContent>
    </Card>
  );
}
