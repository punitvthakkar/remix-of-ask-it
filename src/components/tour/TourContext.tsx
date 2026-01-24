import { createContext, useContext, useState, useCallback, ReactNode } from 'react';
import { supabase } from '@/integrations/supabase/client';
import { useAuth } from '@/contexts/AuthContext';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';

export interface TourStep {
  id: string;
  target: string; // CSS selector for the element to highlight
  title: string;
  content: string;
  placement?: 'top' | 'bottom' | 'left' | 'right';
}

interface TourContextType {
  isActive: boolean;
  currentStep: number;
  steps: TourStep[];
  startTour: (tourId: string, steps: TourStep[]) => void;
  nextStep: () => void;
  prevStep: () => void;
  skipTour: () => void;
  endTour: () => void;
  isTourCompleted: (tourId: string) => boolean;
  completedTours: string[];
  isLoading: boolean;
}

const TourContext = createContext<TourContextType | undefined>(undefined);

export function TourProvider({ children }: { children: ReactNode }) {
  const { user } = useAuth();
  const queryClient = useQueryClient();
  const [isActive, setIsActive] = useState(false);
  const [currentStep, setCurrentStep] = useState(0);
  const [steps, setSteps] = useState<TourStep[]>([]);
  const [activeTourId, setActiveTourId] = useState<string | null>(null);

  // Fetch completed tours
  const { data: completedTours = [], isLoading } = useQuery({
    queryKey: ['tour-progress', user?.id],
    queryFn: async () => {
      if (!user?.id) return [];
      const { data, error } = await supabase
        .from('user_tour_progress')
        .select('tour_id')
        .eq('user_id', user.id);
      if (error) throw error;
      return data.map(d => d.tour_id);
    },
    enabled: !!user?.id,
  });

  // Mutation to save tour completion
  const completeTourMutation = useMutation({
    mutationFn: async ({ tourId, skipped }: { tourId: string; skipped: boolean }) => {
      if (!user?.id) return;
      const { error } = await supabase
        .from('user_tour_progress')
        .upsert({
          user_id: user.id,
          tour_id: tourId,
          skipped,
          completed_at: new Date().toISOString(),
        }, { onConflict: 'user_id,tour_id' });
      if (error) throw error;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['tour-progress', user?.id] });
    },
  });

  const startTour = useCallback((tourId: string, tourSteps: TourStep[]) => {
    setActiveTourId(tourId);
    setSteps(tourSteps);
    setCurrentStep(0);
    setIsActive(true);
  }, []);

  const nextStep = useCallback(() => {
    if (currentStep < steps.length - 1) {
      setCurrentStep(prev => prev + 1);
    } else {
      // Tour completed
      if (activeTourId) {
        completeTourMutation.mutate({ tourId: activeTourId, skipped: false });
      }
      setIsActive(false);
      setActiveTourId(null);
    }
  }, [currentStep, steps.length, activeTourId, completeTourMutation]);

  const prevStep = useCallback(() => {
    if (currentStep > 0) {
      setCurrentStep(prev => prev - 1);
    }
  }, [currentStep]);

  const skipTour = useCallback(() => {
    if (activeTourId) {
      completeTourMutation.mutate({ tourId: activeTourId, skipped: true });
    }
    setIsActive(false);
    setActiveTourId(null);
  }, [activeTourId, completeTourMutation]);

  const endTour = useCallback(() => {
    if (activeTourId) {
      completeTourMutation.mutate({ tourId: activeTourId, skipped: false });
    }
    setIsActive(false);
    setActiveTourId(null);
  }, [activeTourId, completeTourMutation]);

  const isTourCompleted = useCallback((tourId: string) => {
    return completedTours.includes(tourId);
  }, [completedTours]);

  return (
    <TourContext.Provider value={{
      isActive,
      currentStep,
      steps,
      startTour,
      nextStep,
      prevStep,
      skipTour,
      endTour,
      isTourCompleted,
      completedTours,
      isLoading,
    }}>
      {children}
    </TourContext.Provider>
  );
}

export function useTour() {
  const context = useContext(TourContext);
  if (!context) {
    throw new Error('useTour must be used within a TourProvider');
  }
  return context;
}
