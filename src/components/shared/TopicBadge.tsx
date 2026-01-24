import { Badge } from '@/components/ui/badge';
import { TopicCategory, TOPIC_COLORS, TOPIC_LABELS } from '@/types/database';
import { cn } from '@/lib/utils';

interface TopicBadgeProps {
  topic: TopicCategory;
  className?: string;
}

export function TopicBadge({ topic, className }: TopicBadgeProps) {
  return (
    <Badge
      variant="secondary"
      className={cn(TOPIC_COLORS[topic], 'font-normal', className)}
    >
      {TOPIC_LABELS[topic]}
    </Badge>
  );
}
