import { useNavigate } from 'react-router-dom';
import { useQuery } from '@tanstack/react-query';
import { supabase } from '@/integrations/supabase/client';
import { useAuth } from '@/contexts/AuthContext';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { ProgressRing } from '@/components/shared/ProgressRing';
import { Skeleton } from '@/components/ui/skeleton';
import { Mic, Calendar, TrendingUp, Clock } from 'lucide-react';
import { format, formatDistanceToNow } from 'date-fns';
import { Event } from '@/types/database';
import { TourTrigger, EXEC_HOME_TOUR } from '@/components/tour';

export function ExecHome() {
  const navigate = useNavigate();
  const { profile, user } = useAuth();

  const { data: nextEvent, isLoading } = useQuery({
    queryKey: ['next-event', profile?.organization_id],
    queryFn: async () => {
      if (!profile?.organization_id) return null;
      const { data, error } = await supabase
        .from('events')
        .select('*')
        .eq('organization_id', profile.organization_id)
        .eq('status', 'upcoming')
        .gte('event_date', new Date().toISOString())
        .order('event_date', { ascending: true })
        .limit(1)
        .maybeSingle();
      if (error) throw error;
      return data as Event | null;
    },
    enabled: !!profile?.organization_id,
  });

  return (
    <div className="space-y-6 max-w-2xl mx-auto">
      <TourTrigger tourId="exec-home" steps={EXEC_HOME_TOUR} />
      
      <div className="text-center" data-tour="exec-header">
        <h1 className="text-2xl font-bold">Welcome back, {profile?.full_name?.split(' ')[0] || 'there'}!</h1>
        <p className="text-muted-foreground mt-1">Ready to prepare for your next investor meeting?</p>
      </div>

      {/* Next Event Card */}
      {isLoading ? (
        <Skeleton className="h-48" />
      ) : nextEvent ? (
        <Card className="border-primary" data-tour="next-event">
          <CardHeader>
            <div className="flex items-center justify-between">
              <div>
                <p className="text-sm text-muted-foreground">Next Event</p>
                <CardTitle className="text-xl">{nextEvent.title}</CardTitle>
              </div>
              <ProgressRing value={nextEvent.prep_status} size="lg" label="Ready" />
            </div>
          </CardHeader>
          <CardContent className="space-y-4">
            <div className="flex items-center gap-4 text-sm text-muted-foreground">
              <div className="flex items-center gap-1.5">
                <Calendar className="h-4 w-4" />
                {format(new Date(nextEvent.event_date), 'EEEE, MMM d')}
              </div>
              <div className="flex items-center gap-1.5">
                <Clock className="h-4 w-4" />
                {formatDistanceToNow(new Date(nextEvent.event_date), { addSuffix: true })}
              </div>
            </div>
            <Button className="w-full" size="lg" onClick={() => navigate(`/exec/practice?event=${nextEvent.id}`)}>
              <Mic className="mr-2 h-5 w-5" />
              Start Practicing
            </Button>
          </CardContent>
        </Card>
      ) : (
        <Card>
          <CardContent className="py-8 text-center">
            <Calendar className="mx-auto h-12 w-12 text-muted-foreground" />
            <h3 className="mt-4 font-semibold">No upcoming events</h3>
            <p className="text-sm text-muted-foreground mt-1">
              Your IR team hasn't scheduled any events yet.
            </p>
          </CardContent>
        </Card>
      )}

      {/* Quick Actions */}
      <div className="grid grid-cols-2 gap-4">
        <Card 
          className="cursor-pointer hover:border-primary transition-colors" 
          onClick={() => navigate('/exec/practice')}
          data-tour="practice-card"
        >
          <CardContent className="py-6 text-center">
            <Mic className="mx-auto h-8 w-8 text-primary" />
            <p className="mt-2 font-medium">Practice</p>
          </CardContent>
        </Card>
        <Card 
          className="cursor-pointer hover:border-primary transition-colors" 
          onClick={() => navigate('/exec/progress')}
          data-tour="progress-card"
        >
          <CardContent className="py-6 text-center">
            <TrendingUp className="mx-auto h-8 w-8 text-primary" />
            <p className="mt-2 font-medium">View Progress</p>
          </CardContent>
        </Card>
      </div>
    </div>
  );
}
