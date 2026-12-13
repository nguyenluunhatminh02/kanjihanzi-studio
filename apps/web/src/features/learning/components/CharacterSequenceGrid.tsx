/**
 * Character sequence grid for lesson detail (PRD 10.3, 10.4).
 * Displays the ordered characters in a lesson as a clickable grid.
 */

import Link from 'next/link';
import type { LessonCharacterRef } from '@kanjihanzi/shared';
import { cn } from '@/lib/utils';
import { Button } from '@/components/ui/button';
import { Skeleton } from '@/components/ui/skeleton';

interface CharacterSequenceGridProps {
  characters: LessonCharacterRef[];
}

interface CharacterSequenceGridContainerProps {
  characters: LessonCharacterRef[] | undefined;
  isLoading: boolean;
  isError: boolean;
  errorMessage?: string;
  onRetry?: () => void;
}

export function CharacterSequenceGridContainer({
  characters,
  isLoading,
  isError,
  errorMessage,
  onRetry,
}: CharacterSequenceGridContainerProps) {
  if (isLoading) {
    return (
      <div
        className="grid grid-cols-3 gap-3 sm:grid-cols-4 md:grid-cols-5 lg:grid-cols-6"
        aria-busy="true"
        aria-label="Loading characters"
      >
        {Array.from({ length: 8 }, (_, i) => (
          <Skeleton key={i} className="aspect-square rounded-xl" />
        ))}
      </div>
    );
  }

  if (isError) {
    return (
      <div
        className="rounded-xl border border-destructive/30 bg-destructive/5 px-4 py-10 text-center"
        role="alert"
      >
        <p className="font-medium text-destructive">Could not load characters.</p>
        <p className="mt-1 text-sm text-muted-foreground">
          {errorMessage ?? 'Check your connection and try again.'}
        </p>
        {onRetry && (
          <Button variant="outline" className="mt-4" onClick={onRetry}>
            Retry
          </Button>
        )}
      </div>
    );
  }

  if (!characters || characters.length === 0) {
    return (
      <div className="rounded-xl border border-border bg-muted/40 px-4 py-12 text-center">
        <p className="font-medium">No characters in this lesson yet.</p>
        <p className="mt-1 text-sm text-muted-foreground">
          Characters are being prepared for this lesson.
        </p>
      </div>
    );
  }

  return <CharacterSequenceGrid characters={characters} />;
}

function CharacterSequenceGrid({ characters }: CharacterSequenceGridProps) {
  const sorted = [...characters].sort((a, b) => a.sortOrder - b.sortOrder);

  return (
    <div className="space-y-4">
      <p className="text-sm text-muted-foreground">
        {sorted.length} character{sorted.length === 1 ? '' : 's'} in this lesson
      </p>
      <div className="grid grid-cols-3 gap-3 sm:grid-cols-4 md:grid-cols-5 lg:grid-cols-6">
        {sorted.map((char, index) => (
          <CharacterTile
            key={char.characterId}
            characterId={char.characterId}
            glyph={char.glyph}
            index={index}
          />
        ))}
      </div>
    </div>
  );
}

interface CharacterTileProps {
  characterId: string;
  glyph: string;
  index: number;
}

function CharacterTile({ characterId, glyph, index }: CharacterTileProps) {
  return (
    <Link
      href={`/characters/${characterId}`}
      data-testid="character-tile"
      className={cn(
        'group relative flex aspect-square flex-col items-center justify-center gap-1',
        'rounded-xl border border-border bg-card',
        'shadow-sm transition-all duration-150',
        'hover:border-primary/40 hover:shadow-md hover:-translate-y-0.5',
        'focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring',
      )}
    >
      <span
        className="absolute left-2 top-1.5 text-[10px] font-medium text-muted-foreground/60"
        aria-hidden="true"
      >
        {index + 1}
      </span>
      <span className="font-serif text-3xl leading-none sm:text-4xl">{glyph}</span>
      <span className="text-[10px] font-medium text-muted-foreground opacity-0 transition-opacity group-hover:opacity-100">
        View details
      </span>
    </Link>
  );
}
