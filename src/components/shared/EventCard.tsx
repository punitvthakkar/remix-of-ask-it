import * as React from 'react';
import { format, formatDistanceToNow, isPast, isToday } from 'date-fns';
import { Card, CardContent, CardHeader } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { Progress } from '@/components/ui/progress';
import { Calendar, MapPin, Clock } from 'lucide-react';
import { Event, EVENT_TYPE_LABELS } from '@/types/database';
import { cn } from '@/lib/utils';

interface EventCardProps {
  event: Event;
  onClick?: () => void;
  variant?: 'default' | 'compact';
}

const EventCard = React.forwardRef<HTMLDivElement, EventCardProps>(
  ({ event, onClick, variant = 'default' }, ref) => {
    const eventDate = new Date(event.event_date);
    const isEventPast = isPast(eventDate);
    const isEventToday = isToday(eventDate);

    const getStatusColor = () => {
      if (event.status === 'completed') return 'bg-green-100 text-green-800 dark:bg-green-900 dark:text-green-200';
      if (event.status === 'cancelled') return 'bg-gray-100 text-gray-800 dark:bg-gray-900 dark:text-gray-200';
      if (isEventToday) return 'bg-orange-100 text-orange-800 dark:bg-orange-900 dark:text-orange-200';
      if (isEventPast) return 'bg-red-100 text-red-800 dark:bg-red-900 dark:text-red-200';
      return 'bg-blue-100 text-blue-800 dark:bg-blue-900 dark:text-blue-200';
    };

    const getStatusLabel = () => {
      if (event.status === 'completed') return 'Completed';
      if (event.status === 'cancelled') return 'Cancelled';
      if (isEventToday) return 'Today';
      if (isEventPast) return 'Past';
      return formatDistanceToNow(eventDate, { addSuffix: true });
    };

    const getPrepStatusColor = () => {
      if (event.prep_status >= 80) return 'bg-green-500';
      if (event.prep_status >= 50) return 'bg-yellow-500';
      return 'bg-red-500';
    };

    if (variant === 'compact') {
      return (
        <Card
          ref={ref}
          className={cn(
            'cursor-pointer transition-all hover:shadow-md',
            onClick && 'hover:border-primary'
          )}
          onClick={onClick}
        >
          <CardContent className="p-4">
            <div className="flex items-start justify-between gap-4">
              <div className="flex-1 min-w-0">
                <p className="font-medium truncate">{event.title}</p>
                <div className="flex items-center gap-2 mt-1 text-sm text-muted-foreground">
                  <Calendar className="h-3 w-3" />
                  <span>{format(eventDate, 'MMM d, yyyy')}</span>
                </div>
              </div>
              <Badge className={cn('shrink-0', getStatusColor())} variant="secondary">
                {getStatusLabel()}
              </Badge>
            </div>
          </CardContent>
        </Card>
      );
    }

    return (
      <Card
        ref={ref}
        className={cn(
          'cursor-pointer transition-all hover:shadow-md',
          onClick && 'hover:border-primary'
        )}
        onClick={onClick}
      >
        <CardHeader className="pb-2">
          <div className="flex items-start justify-between gap-4">
            <div className="flex-1 min-w-0">
              <h3 className="font-semibold text-lg truncate">{event.title}</h3>
              <p className="text-sm text-muted-foreground">
                {EVENT_TYPE_LABELS[event.event_type]}
              </p>
            </div>
            <Badge className={cn(getStatusColor())} variant="secondary">
              {getStatusLabel()}
            </Badge>
          </div>
        </CardHeader>
        <CardContent className="space-y-4">
          <div className="flex flex-wrap gap-4 text-sm text-muted-foreground">
            <div className="flex items-center gap-1.5">
              <Calendar className="h-4 w-4" />
              <span>{format(eventDate, 'EEEE, MMMM d, yyyy')}</span>
            </div>
            <div className="flex items-center gap-1.5">
              <Clock className="h-4 w-4" />
              <span>{format(eventDate, 'h:mm a')}</span>
            </div>
            {event.location && (
              <div className="flex items-center gap-1.5">
                <MapPin className="h-4 w-4" />
                <span>{event.location}</span>
              </div>
            )}
          </div>

          <div className="space-y-2">
            <div className="flex items-center justify-between text-sm">
              <span className="text-muted-foreground">Prep Status</span>
              <span className="font-medium">{event.prep_status}%</span>
            </div>
            <Progress value={event.prep_status} className={cn('h-2', getPrepStatusColor())} />
          </div>
        </CardContent>
      </Card>
    );
  }
);

EventCard.displayName = 'EventCard';

export { EventCard };
