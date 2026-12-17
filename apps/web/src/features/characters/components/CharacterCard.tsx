/**
 * Dictionary grid card: glyph, primary meaning, readings preview, stroke count.
 */

import Link from 'next/link';
import type { CharacterSummary } from '@kanjihanzi/shared';
import { Badge } from '@/components/ui/badge';
import { formatReadingsPreview } from '@/features/characters/api/queries';
import { cn } from '@/lib/utils';

interface CharacterCardProps {
  character: CharacterSummary;
  className?: string;
}

export function CharacterCard({ character, className }: CharacterCardProps) {
  const readings = formatReadingsPreview(character);
  const rawPrimaryMeaning = character.meanings[0];
  const primaryMeaning =
    rawPrimaryMeaning && rawPrimaryMeaning !== character.glyph
      ? rawPrimaryMeaning
      : null;

  return (
    <Link
      href={`/characters/${character.id}`}
      data-testid="character-card"
      className={cn(
        'group flex flex-col overflow-hidden rounded-xl border border-border bg-card shadow-sm transition-colors',
        'hover:border-primary/40 hover:bg-accent/40 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 focus-visible:ring-offset-background',
        className,
      )}
      aria-label={`Open character ${character.glyph}`}
    >
      <div
        className="flex items-center justify-center py-8 text-6xl font-serif leading-none transition-transform group-hover:scale-105 motion-reduce:group-hover:scale-100"
        aria-hidden="true"
      >
        {character.glyph}
      </div>
      <div className="flex flex-1 flex-col gap-1 border-t border-border px-3 py-3">
        <p className="line-clamp-1 text-sm font-medium">{primaryMeaning ?? '—'}</p>
        {character.meanings.length > 1 ? (
          <p className="line-clamp-1 text-xs text-muted-foreground">
            {character.meanings.slice(1).join(', ')}
          </p>
        ) : null}
        {readings ? <p className="line-clamp-1 text-xs text-muted-foreground">{readings}</p> : null}
        <div className="mt-2 flex flex-wrap items-center gap-1.5">
          <Badge variant="secondary" className="text-[10px]">
            {character.strokeCount} strokes
          </Badge>
          <Badge variant="outline" className="text-[10px]">
            {scriptVariantLabel(character.scriptVariant)}
          </Badge>
        </div>
      </div>
    </Link>
  );
}

/** Human-readable script variant label for badges and filters. */
export function scriptVariantLabel(variant: string): string {
  switch (variant) {
    case 'JAPANESE_KANJI':
      return 'Japanese Kanji';
    case 'CHINESE_SIMPLIFIED':
      return 'Simplified';
    case 'CHINESE_TRADITIONAL':
      return 'Traditional';
    default:
      return variant;
  }
}
