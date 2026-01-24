import { Card, CardContent, CardHeader } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { TopicBadge } from './TopicBadge';
import { PriorityBadge } from './PriorityBadge';
import { Question } from '@/types/database';
import { ChevronDown, ChevronUp, MessageSquare } from 'lucide-react';
import { useState } from 'react';
import { cn } from '@/lib/utils';

interface QuestionCardProps {
  question: Question;
  onClick?: () => void;
  showTalkingPoints?: boolean;
  actions?: React.ReactNode;
}

export function QuestionCard({
  question,
  onClick,
  showTalkingPoints = true,
  actions,
}: QuestionCardProps) {
  const [isExpanded, setIsExpanded] = useState(false);

  const talkingPoints = question.talking_points || [];
  const hasTalkingPoints = talkingPoints.length > 0;

  return (
    <Card
      className={cn(
        'transition-all',
        onClick && 'cursor-pointer hover:shadow-md hover:border-primary'
      )}
      onClick={onClick}
    >
      <CardHeader className="pb-2">
        <div className="flex items-start justify-between gap-4">
          <div className="flex-1">
            <p className="font-medium leading-relaxed">{question.question_text}</p>
            <div className="flex flex-wrap items-center gap-2 mt-2">
              <TopicBadge topic={question.topic} />
              <PriorityBadge priority={question.priority} />
              {question.source && (
                <span className="text-xs text-muted-foreground">
                  Source: {question.source}
                </span>
              )}
            </div>
          </div>
          {actions}
        </div>
      </CardHeader>

      {showTalkingPoints && hasTalkingPoints && (
        <CardContent className="pt-0">
          <Button
            variant="ghost"
            size="sm"
            className="gap-2 px-0 text-muted-foreground hover:text-foreground"
            onClick={(e) => {
              e.stopPropagation();
              setIsExpanded(!isExpanded);
            }}
          >
            <MessageSquare className="h-4 w-4" />
            {talkingPoints.length} Talking Point{talkingPoints.length !== 1 ? 's' : ''}
            {isExpanded ? (
              <ChevronUp className="h-4 w-4" />
            ) : (
              <ChevronDown className="h-4 w-4" />
            )}
          </Button>

          {isExpanded && (
            <ul className="mt-3 space-y-2 pl-4 border-l-2 border-primary/20">
              {talkingPoints
                .sort((a, b) => a.order_index - b.order_index)
                .map((tp) => (
                  <li key={tp.id} className="text-sm text-muted-foreground">
                    {tp.talking_point}
                  </li>
                ))}
            </ul>
          )}
        </CardContent>
      )}
    </Card>
  );
}
