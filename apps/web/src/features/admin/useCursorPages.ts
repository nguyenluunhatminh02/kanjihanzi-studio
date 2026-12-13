'use client';

import { useEffect, useState } from 'react';
import type { PaginatedApiSuccess } from '@kanjihanzi/shared';

/**
 * Minimal shape of the TanStack list-query hooks in lib/api/hooks/useAdmin.
 * Only the fields the cursor accumulator needs are required.
 */
export interface CursorQueryResult<TItem> {
  data?: PaginatedApiSuccess<TItem>;
  isError: boolean;
  error: unknown;
}

interface LoadedPage<TItem> {
  /** Cursor used to request this page; undefined for the first page. */
  cursor: string | undefined;
  /** null while the page request is still in flight. */
  items: TItem[] | null;
  nextCursor: string | null;
}

const INITIAL_PAGE: LoadedPage<never> = {
  cursor: undefined,
  items: null,
  nextCursor: null,
};

/**
 * Accumulates cursor-paginated pages for admin list views.
 *
 * The caller must remount the component (React `key`) whenever filters
 * change so pagination state restarts from the first page. Without
 * `placeholderData`, TanStack Query returns `data === undefined` while a
 * new page key loads, which is what makes the fill guard safe.
 */
export function useCursorPages<TItem>(query: CursorQueryResult<TItem>) {
  const [pages, setPages] = useState<Array<LoadedPage<TItem>>>(() => [
    INITIAL_PAGE as LoadedPage<TItem>,
  ]);

  const { data } = query;

  useEffect(() => {
    if (!data) return;
    setPages((prev) => {
      const last = prev[prev.length - 1];
      // Already filled (or a stale duplicate) — ignore.
      if (last.items !== null) return prev;
      return [
        ...prev.slice(0, -1),
        {
          cursor: last.cursor,
          items: data.data,
          nextCursor: data.page?.nextCursor ?? null,
        },
      ];
    });
  }, [data]);

  const lastPage = pages[pages.length - 1];
  const isInitialLoading = pages[0].items === null;
  const items: TItem[] = [];
  for (const page of pages) {
    if (page.items) items.push(...page.items);
  }

  const hasMore = lastPage.items !== null && lastPage.nextCursor !== null;

  const loadMore = () => {
    if (lastPage.items === null || lastPage.nextCursor === null) return;
    const nextCursor = lastPage.nextCursor;
    setPages((prev) => [
      ...prev,
      { cursor: nextCursor, items: null, nextCursor: null },
    ]);
  };

  return {
    items,
    hasMore,
    loadMore,
    isInitialLoading,
    isFetching: !isInitialLoading && lastPage.items === null,
    isError: query.isError,
    error: query.error,
  };
}
