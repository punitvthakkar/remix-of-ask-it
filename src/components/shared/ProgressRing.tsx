import * as React from 'react';
import { cn } from '@/lib/utils';

interface ProgressRingProps {
  value: number;
  size?: 'sm' | 'md' | 'lg' | 'xl' | number;
  strokeWidth?: number;
  className?: string;
  showLabel?: boolean;
  label?: string;
}

const sizeConfig = {
  sm: { size: 48, strokeWidth: 4, fontSize: 'text-xs' },
  md: { size: 64, strokeWidth: 5, fontSize: 'text-sm' },
  lg: { size: 96, strokeWidth: 6, fontSize: 'text-lg' },
  xl: { size: 128, strokeWidth: 8, fontSize: 'text-2xl' },
};

const ProgressRing = React.forwardRef<HTMLDivElement, ProgressRingProps>(
  (
    {
      value,
      size = 'md',
      strokeWidth: customStrokeWidth,
      className,
      showLabel = true,
      label,
    },
    ref
  ) => {
    // Handle numeric size or preset size
    const isNumericSize = typeof size === 'number';
    const config = isNumericSize 
      ? { size, strokeWidth: customStrokeWidth || 4, fontSize: 'text-xs' }
      : sizeConfig[size];
    
    const actualStrokeWidth = customStrokeWidth || config.strokeWidth;
    const radius = (config.size - actualStrokeWidth) / 2;
    const circumference = radius * 2 * Math.PI;
    const offset = circumference - (value / 100) * circumference;

    const getColor = () => {
      if (value >= 80) return 'text-green-500';
      if (value >= 50) return 'text-yellow-500';
      return 'text-red-500';
    };

    return (
      <div ref={ref} className={cn('relative inline-flex items-center justify-center', className)}>
        <svg
          width={config.size}
          height={config.size}
          className="transform -rotate-90"
        >
          {/* Background circle */}
          <circle
            cx={config.size / 2}
            cy={config.size / 2}
            r={radius}
            fill="none"
            stroke="currentColor"
            strokeWidth={actualStrokeWidth}
            className="text-muted"
          />
          {/* Progress circle */}
          <circle
            cx={config.size / 2}
            cy={config.size / 2}
            r={radius}
            fill="none"
            stroke="currentColor"
            strokeWidth={actualStrokeWidth}
            strokeDasharray={circumference}
            strokeDashoffset={offset}
            strokeLinecap="round"
            className={cn('transition-all duration-500 ease-out', getColor())}
          />
        </svg>
        {showLabel && (
          <div className="absolute inset-0 flex flex-col items-center justify-center">
            <span className={cn('font-semibold', config.fontSize)}>{value}%</span>
            {label && <span className="text-xs text-muted-foreground">{label}</span>}
          </div>
        )}
      </div>
    );
  }
);
ProgressRing.displayName = 'ProgressRing';

export { ProgressRing };
