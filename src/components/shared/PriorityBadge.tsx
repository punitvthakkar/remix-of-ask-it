import { Badge } from '@/components/ui/badge';
import { PriorityLevel, PRIORITY_COLORS } from '@/types/database';
import { cn } from '@/lib/utils';

interface PriorityBadgeProps {
  priority: PriorityLevel;
  className?: string;
}

const PRIORITY_LABELS: Record<PriorityLevel, string> = {
  low: 'Low',
  medium: 'Medium',
  high: 'High',
  critical: 'Critical',
};

export function PriorityBadge({ priority, className }: PriorityBadgeProps) {
  return (
    <Badge
      variant="secondary"
      className={cn(PRIORITY_COLORS[priority], 'font-normal', className)}
    >
      {PRIORITY_LABELS[priority]}
    </Badge>
  );
}
