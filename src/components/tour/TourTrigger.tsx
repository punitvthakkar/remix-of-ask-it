import { useEffect } from 'react';
import { useTour, TourStep } from './TourContext';

interface TourTriggerProps {
  tourId: string;
  steps: TourStep[];
  autoStart?: boolean;
  delay?: number;
}

/**
 * Component that triggers a tour automatically or provides manual control.
 * Place this in any page to enable a tour for that page.
 */
export function TourTrigger({ tourId, steps, autoStart = true, delay = 500 }: TourTriggerProps) {
  const { startTour, isTourCompleted, isLoading, isActive } = useTour();

  useEffect(() => {
    if (isLoading || isActive) return;
    if (!autoStart) return;
    if (isTourCompleted(tourId)) return;

    // Delay to let the page render first
    const timer = setTimeout(() => {
      startTour(tourId, steps);
    }, delay);

    return () => clearTimeout(timer);
  }, [tourId, steps, autoStart, delay, startTour, isTourCompleted, isLoading, isActive]);

  return null;
}
