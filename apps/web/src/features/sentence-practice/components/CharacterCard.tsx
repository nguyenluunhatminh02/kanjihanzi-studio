/**
 * Individual character card for sentence practice analysis view.
 * Displays glyph, status, and practice availability.
 */

'use client';

import { Badge } from '@/components/ui/badge';
import { Card } from '@/components/ui/card';
import { CheckCircle2, XCircle, Loader2, AlertCircle } from 'lucide-react';
import type { SentenceAnalysisCharacter } from '../types';
import { cn } from '@/lib/utils';

interface CharacterCardProps {
  character: SentenceAnalysisCharacter;
  onClick?: () => void;
  disabled?: boolean;
}

const STATUS_CONFIG = {
  NOT_STARTED: {
    label: 'Not Started',
    variant: 'secondary' as const,
    icon: null,
  },
  IN_PROGRESS: {
    label: 'In Progress',
    variant: 'default' as const,
    icon: Loader2,
  },
  COMPLETED: {
    label: 'Completed',
    variant: 'default' as const,
    icon: CheckCircle2,
  },
  NEEDS_REVIEW: {
    label: 'Needs Review',
    variant: 'destructive' as const,
    icon: AlertCircle,
  },
  UNSUPPORTED: {
    label: 'Unsupported',
    variant: 'outline' as const,
    icon: XCircle,
  },
};

export function CharacterCard({ character, onClick, disabled = false }: CharacterCardProps) {
  const { character: glyph, status, strokeDataAvailable, strokeCount, type } = character;
  const isUnsupportedKana =
    status === 'UNSUPPORTED' && (type === 'HIRAGANA' || type === 'KATAKANA');
  const config = isUnsupportedKana
    ? { ...STATUS_CONFIG.UNSUPPORTED, label: 'Kana practice coming soon' }
    : STATUS_CONFIG[status];
  const StatusIcon = config.icon;

  const isPracticeable = status !== 'UNSUPPORTED';
  const isClickable = isPracticeable && onClick && !disabled;

  return (
    <Card
      data-testid="character-card"
      className={cn(
        'relative flex flex-col items-center justify-center p-3 text-center transition-all',
        isClickable && 'cursor-pointer hover:border-primary hover:shadow-md',
        !isPracticeable && 'opacity-60',
        disabled && 'cursor-not-allowed opacity-50',
      )}
      onClick={isClickable ? onClick : undefined}
      role={isClickable ? 'button' : undefined}
      tabIndex={isClickable ? 0 : undefined}
      onKeyDown={
        isClickable
          ? (e) => {
              if (e.key === 'Enter' || e.key === ' ') {
                e.preventDefault();
                onClick?.();
              }
            }
          : undefined
      }
      aria-label={`${glyph} - ${config.label}${isClickable ? ' - Click to practice' : ''}`}
    >
      {/* Glyph */}
      <div className="text-3xl font-bold mb-2">{glyph}</div>

      {/* Stroke count */}
      {strokeCount !== undefined && (
        <div className="text-xs text-muted-foreground mb-1">{strokeCount} strokes</div>
      )}

      {/* Stroke data availability — plain line so it never competes with the status pill */}
      <div
        className={cn(
          'mb-2 text-[10px] leading-tight',
          strokeDataAvailable
            ? 'text-green-600 dark:text-green-400'
            : 'text-orange-600 dark:text-orange-400',
        )}
      >
        {strokeDataAvailable ? 'Stroke data' : 'No stroke data'}
      </div>

      {/* Status chip — constrained to the card so it cannot spill past the border */}
      <Badge
        variant={config.variant}
        className="max-w-full justify-center whitespace-normal break-words px-2 py-0.5 text-center text-[10px] leading-tight"
      >
        {StatusIcon && <StatusIcon className="mr-1 h-3 w-3 shrink-0" />}
        {config.label}
      </Badge>

      {/* Character type indicator */}
      {type !== 'KANJI' && type !== 'HANZI' && (
        <div className="absolute top-1 right-1">
          <Badge variant="outline" className="text-[9px] px-1 py-0">
            {type}
          </Badge>
        </div>
      )}
    </Card>
  );
}
