import { useNavigate } from 'react-router-dom';
import { useQuery } from '@tanstack/react-query';
import { supabase } from '@/integrations/supabase/client';
import { useAuth } from '@/contexts/AuthContext';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { EventCard } from '@/components/shared/EventCard';
import { EmptyState } from '@/components/shared/EmptyState';
import { Skeleton } from '@/components/ui/skeleton';
import { Calendar, Plus, Users, FileText, TrendingUp } from 'lucide-react';
import { Event } from '@/types/database';

export function IRDashboard() {
  const navigate = useNavigate();
  const { profile } = useAuth();

  const { data: events, isLoading: eventsLoading } = useQuery({
    queryKey: ['events', profile?.organization_id],
    queryFn: async () => {
      if (!profile?.organization_id) return [];
      const { data, error } = await supabase
        .from('events')
        .select('*')
        .eq('organization_id', profile.organization_id)
        .order('event_date', { ascending: true })
        .limit(5);
      if (error) throw error;
      return data as Event[];
    },
    enabled: !!profile?.organization_id,
  });

  const upcomingEvents = events?.filter(e => e.status === 'upcoming') || [];

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-2xl font-bold">IR Command Center</h1>
          <p className="text-muted-foreground">Manage investor events and executive preparation</p>
        </div>
        <Button onClick={() => navigate('/ir/events/new')}>
          <Plus className="mr-2 h-4 w-4" />
          New Event
        </Button>
      </div>

      {/* Quick Stats */}
      <div className="grid gap-4 md:grid-cols-4">
        <Card>
          <CardHeader className="flex flex-row items-center justify-between pb-2">
            <CardTitle className="text-sm font-medium">Upcoming Events</CardTitle>
            <Calendar className="h-4 w-4 text-muted-foreground" />
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold">{upcomingEvents.length}</div>
          </CardContent>
        </Card>
        <Card>
          <CardHeader className="flex flex-row items-center justify-between pb-2">
            <CardTitle className="text-sm font-medium">Q&A Bank</CardTitle>
            <FileText className="h-4 w-4 text-muted-foreground" />
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold">--</div>
          </CardContent>
        </Card>
        <Card>
          <CardHeader className="flex flex-row items-center justify-between pb-2">
            <CardTitle className="text-sm font-medium">Practice Sessions</CardTitle>
            <TrendingUp className="h-4 w-4 text-muted-foreground" />
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold">--</div>
          </CardContent>
        </Card>
        <Card>
          <CardHeader className="flex flex-row items-center justify-between pb-2">
            <CardTitle className="text-sm font-medium">Team Members</CardTitle>
            <Users className="h-4 w-4 text-muted-foreground" />
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold">--</div>
          </CardContent>
        </Card>
      </div>

      {/* Upcoming Events */}
      <div>
        <div className="flex items-center justify-between mb-4">
          <h2 className="text-lg font-semibold">Upcoming Events</h2>
          <Button variant="ghost" onClick={() => navigate('/ir/events')}>View All</Button>
        </div>
        {eventsLoading ? (
          <div className="grid gap-4 md:grid-cols-2">
            {[1, 2].map(i => <Skeleton key={i} className="h-48" />)}
          </div>
        ) : upcomingEvents.length > 0 ? (
          <div className="grid gap-4 md:grid-cols-2">
            {upcomingEvents.slice(0, 4).map(event => (
              <EventCard key={event.id} event={event} onClick={() => navigate(`/ir/events/${event.id}`)} />
            ))}
          </div>
        ) : (
          <EmptyState
            icon={Calendar}
            title="No upcoming events"
            description="Create your first investor event to get started."
            action={
              <Button onClick={() => navigate('/ir/events/new')}>
                <Plus className="mr-2 h-4 w-4" />
                Create Event
              </Button>
            }
          />
        )}
      </div>
    </div>
  );
}
