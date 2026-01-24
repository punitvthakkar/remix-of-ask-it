import { useEffect, useState, useCallback } from 'react';
import { useTour } from './TourContext';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardFooter, CardHeader, CardTitle } from '@/components/ui/card';
import { X, ChevronLeft, ChevronRight } from 'lucide-react';
import { cn } from '@/lib/utils';

interface Position {
  top: number;
  left: number;
  width: number;
  height: number;
}

export function TourSpotlight() {
  const { isActive, currentStep, steps, nextStep, prevStep, skipTour } = useTour();
  const [targetPosition, setTargetPosition] = useState<Position | null>(null);
  const [tooltipPosition, setTooltipPosition] = useState<{ top: number; left: number }>({ top: 0, left: 0 });

  const currentStepData = steps[currentStep];

  const updatePositions = useCallback(() => {
    if (!currentStepData?.target) return;

    const element = document.querySelector(currentStepData.target);
    if (!element) {
      // Element not found, try to proceed
      setTargetPosition(null);
      return;
    }

    const rect = element.getBoundingClientRect();
    const padding = 8;

    setTargetPosition({
      top: rect.top - padding + window.scrollY,
      left: rect.left - padding,
      width: rect.width + padding * 2,
      height: rect.height + padding * 2,
    });

    // Calculate tooltip position based on placement
    const placement = currentStepData.placement || 'bottom';
    const tooltipWidth = 320;
    const tooltipHeight = 180;
    let tooltipTop = 0;
    let tooltipLeft = 0;

    switch (placement) {
      case 'top':
        tooltipTop = rect.top + window.scrollY - tooltipHeight - 20;
        tooltipLeft = rect.left + rect.width / 2 - tooltipWidth / 2;
        break;
      case 'bottom':
        tooltipTop = rect.bottom + window.scrollY + 20;
        tooltipLeft = rect.left + rect.width / 2 - tooltipWidth / 2;
        break;
      case 'left':
        tooltipTop = rect.top + window.scrollY + rect.height / 2 - tooltipHeight / 2;
        tooltipLeft = rect.left - tooltipWidth - 20;
        break;
      case 'right':
        tooltipTop = rect.top + window.scrollY + rect.height / 2 - tooltipHeight / 2;
        tooltipLeft = rect.right + 20;
        break;
    }

    // Keep tooltip within viewport
    tooltipLeft = Math.max(16, Math.min(tooltipLeft, window.innerWidth - tooltipWidth - 16));
    tooltipTop = Math.max(16, tooltipTop);

    setTooltipPosition({ top: tooltipTop, left: tooltipLeft });
  }, [currentStepData]);

  useEffect(() => {
    if (!isActive) return;

    updatePositions();

    // Scroll element into view
    if (currentStepData?.target) {
      const element = document.querySelector(currentStepData.target);
      element?.scrollIntoView({ behavior: 'smooth', block: 'center' });
      // Update positions after scroll
      setTimeout(updatePositions, 300);
    }

    window.addEventListener('resize', updatePositions);
    window.addEventListener('scroll', updatePositions);

    return () => {
      window.removeEventListener('resize', updatePositions);
      window.removeEventListener('scroll', updatePositions);
    };
  }, [isActive, currentStep, currentStepData, updatePositions]);

  if (!isActive || !currentStepData) return null;

  return (
    <>
      {/* Overlay */}
      <div className="fixed inset-0 z-[9998] pointer-events-none">
        {/* Dark overlay with cutout */}
        <svg className="absolute inset-0 w-full h-full" style={{ pointerEvents: 'none' }}>
          <defs>
            <mask id="spotlight-mask">
              <rect x="0" y="0" width="100%" height="100%" fill="white" />
              {targetPosition && (
                <rect
                  x={targetPosition.left}
                  y={targetPosition.top}
                  width={targetPosition.width}
                  height={targetPosition.height}
                  rx="8"
                  fill="black"
                />
              )}
            </mask>
          </defs>
          <rect
            x="0"
            y="0"
            width="100%"
            height="100%"
            fill="rgba(0, 0, 0, 0.75)"
            mask="url(#spotlight-mask)"
          />
        </svg>

        {/* Highlight border */}
        {targetPosition && (
          <div
            className="absolute border-2 border-primary rounded-lg animate-pulse"
            style={{
              top: targetPosition.top,
              left: targetPosition.left,
              width: targetPosition.width,
              height: targetPosition.height,
              boxShadow: '0 0 0 4px hsl(var(--primary) / 0.3)',
            }}
          />
        )}
      </div>

      {/* Tooltip */}
      <Card
        className={cn(
          "fixed z-[9999] w-80 shadow-2xl border-primary/20",
          "animate-in fade-in-0 zoom-in-95 duration-200"
        )}
        style={{
          top: tooltipPosition.top,
          left: tooltipPosition.left,
        }}
      >
        <CardHeader className="pb-2">
          <div className="flex items-center justify-between">
            <CardTitle className="text-lg">{currentStepData.title}</CardTitle>
            <Button
              variant="ghost"
              size="icon"
              className="h-6 w-6"
              onClick={skipTour}
            >
              <X className="h-4 w-4" />
            </Button>
          </div>
          <div className="text-xs text-muted-foreground">
            Step {currentStep + 1} of {steps.length}
          </div>
        </CardHeader>
        <CardContent className="pb-4">
          <p className="text-sm text-muted-foreground">{currentStepData.content}</p>
        </CardContent>
        <CardFooter className="flex justify-between pt-0">
          <Button
            variant="ghost"
            size="sm"
            onClick={skipTour}
            className="text-muted-foreground"
          >
            Skip tour
          </Button>
          <div className="flex gap-2">
            {currentStep > 0 && (
              <Button variant="outline" size="sm" onClick={prevStep}>
                <ChevronLeft className="h-4 w-4 mr-1" />
                Back
              </Button>
            )}
            <Button size="sm" onClick={nextStep}>
              {currentStep === steps.length - 1 ? 'Finish' : 'Next'}
              {currentStep < steps.length - 1 && <ChevronRight className="h-4 w-4 ml-1" />}
            </Button>
          </div>
        </CardFooter>
      </Card>
    </>
  );
}
