/**
 * Responsive character card grid with loading, empty and error states.
 */

import type { CharacterSummary } from "@kanjihanzi/shared";
import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import { CharacterCard } from "@/features/characters/components/CharacterCard";

interface CharacterGridProps {
  characters: CharacterSummary[];
  isLoading: boolean;
  isError: boolean;
  errorMessage?: string;
  hasNextPage: boolean;
  isFetchingNextPage: boolean;
  onLoadMore: () => void;
  onRetry: () => void;
}

const SKELETON_COUNT = 8;

export function CharacterGrid({
  characters,
  isLoading,
  isError,
  errorMessage,
  hasNextPage,
  isFetchingNextPage,
  onLoadMore,
  onRetry,
}: CharacterGridProps) {
  if (isLoading) {
    return (
      <div
        className="grid grid-cols-2 gap-4 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-5"
        aria-busy="true"
        aria-label="Loading characters"
      >
        {Array.from({ length: SKELETON_COUNT }, (_, i) => (
          <Skeleton key={i} className="h-52 rounded-xl" />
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
        <p className="font-medium text-destructive">
          Could not load characters.
        </p>
        <p className="mt-1 text-sm text-muted-foreground">
          {errorMessage ?? "Check your connection and try again."}
        </p>
        <Button variant="outline" className="mt-4" onClick={onRetry}>
          Retry
        </Button>
      </div>
    );
  }

  if (characters.length === 0) {
    return (
      <div className="rounded-xl border border-border bg-muted/40 px-4 py-12 text-center">
        <p className="font-medium">No characters match your search.</p>
        <p className="mt-1 text-sm text-muted-foreground">
          Try a different glyph, meaning, reading, or filter.
        </p>
      </div>
    );
  }

  return (
    <div className="space-y-6">
      <div className="grid grid-cols-2 gap-4 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-5">
        {characters.map((character) => (
          <CharacterCard key={character.id} character={character} />
        ))}
      </div>

      <div className="flex flex-col items-center gap-2">
        <p className="text-sm text-muted-foreground" aria-live="polite">
          Showing {characters.length} character
          {characters.length === 1 ? "" : "s"}
        </p>
        {hasNextPage ? (
          <Button
            variant="outline"
            onClick={onLoadMore}
            loading={isFetchingNextPage}
            disabled={isFetchingNextPage}
          >
            {isFetchingNextPage ? "Loading…" : "Load more"}
          </Button>
        ) : (
          <p className="text-xs text-muted-foreground">End of results</p>
        )}
      </div>
    </div>
  );
}
