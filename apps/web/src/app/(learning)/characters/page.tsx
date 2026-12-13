/**
 * Character Dictionary page (PRD 10.4, E03-02, E03-03).
 *
 * - Search box (glyph / meaning / reading)
 * - Filters: language, script variant, level
 * - Cursor-paginated grid via TanStack Query infinite query
 * - Character cards
 */

"use client";

import { useCallback, useMemo, useState } from "react";
import type { CharacterDictionaryQuery } from "@/features/characters/api/queries";
import { useCharacterDictionary } from "@/features/characters/api/queries";
import { CharacterGrid } from "@/features/characters/components/CharacterGrid";
import { DictionaryFilters } from "@/features/characters/components/DictionaryFilters";

const PAGE_SIZE = 20;

export default function CharactersPage() {
  const [query, setQuery] = useState<CharacterDictionaryQuery>({
    limit: PAGE_SIZE,
  });

  const { data, isLoading, isError, error, hasNextPage, isFetchingNextPage, fetchNextPage, refetch } =
    useCharacterDictionary(query);

  const allCharacters = useMemo(
    () => data?.pages.flatMap((page) => page.data) ?? [],
    [data],
  );

  const handleQueryChange = useCallback((next: CharacterDictionaryQuery) => {
    setQuery({ ...next, limit: PAGE_SIZE });
  }, []);

  const errorMessage =
    error instanceof Error ? error.message : "Something went wrong";

  return (
    <div className="container mx-auto px-4 py-8 md:py-12">
      <header className="mb-8">
        <h1 className="text-3xl font-bold tracking-tight md:text-4xl">
          Character Dictionary
        </h1>
        <p className="mt-2 text-muted-foreground">
          Browse and search Japanese Kanji and Chinese Hanzi. Tap a character to
          see readings, meanings, vocabulary, and practice options.
        </p>
      </header>

      <section aria-label="Search and filters" className="mb-8">
        <DictionaryFilters query={query} onQueryChange={handleQueryChange} />
      </section>

      <section aria-label="Character results">
        <CharacterGrid
          characters={allCharacters}
          isLoading={isLoading}
          isError={isError}
          errorMessage={errorMessage}
          hasNextPage={hasNextPage ?? false}
          isFetchingNextPage={isFetchingNextPage}
          onLoadMore={() => fetchNextPage()}
          onRetry={() => refetch()}
        />
      </section>
    </div>
  );
}
