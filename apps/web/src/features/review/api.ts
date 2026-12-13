/**
 * Data hooks for the review queue (PRD sections 20.8, 20.10, 24.4).
 *
 * Reuses the shared review hooks from lib/api/hooks/useReview for stats and
 * completion, and adds a cursor-paginated due queue plus stroke-data loading
 * for the writing canvas used inside a review session.
 */

import { useInfiniteQuery, useQuery } from "@tanstack/react-query";
import { apiClient } from "@/lib/api/client";
import { queryKeys } from "@/lib/api/hooks/queryKeys";
import {
  useCompleteReview,
  useReviewStats,
} from "@/lib/api/hooks/useReview";
import type {
  ApiSuccess,
  CharacterStrokeData,
  LanguageCode,
  PaginatedApiSuccess,
  ReviewDueItem,
  StrokeDataResponse,
} from "@kanjihanzi/shared";

export { useCompleteReview, useReviewStats };

/** Page size for the due queue (max 100 per PRD section 20.10). */
const QUEUE_PAGE_SIZE = 50;

/**
 * Cursor-paginated due queue for GET /review/due.
 * Pass `language` to restrict the session to one track (PRD section 24.4).
 */
export function useDueReviewQueue(language?: LanguageCode) {
  const filters = {
    language: language ?? "all",
    limit: QUEUE_PAGE_SIZE,
  };

  return useInfiniteQuery({
    queryKey: queryKeys.review.due(filters),
    queryFn: async ({ pageParam }) => {
      const params = new URLSearchParams();
      params.set("limit", String(QUEUE_PAGE_SIZE));
      if (language) params.set("language", language);
      if (pageParam) params.set("cursor", pageParam);

      return apiClient.get<PaginatedApiSuccess<ReviewDueItem>>(
        `/review/due?${params.toString()}`,
      );
    },
    initialPageParam: undefined as string | undefined,
    getNextPageParam: (lastPage) => lastPage.page.nextCursor ?? undefined,
    select: (data) => data.pages.flatMap((page) => page.data),
  });
}

/**
 * Resolve a stroke asset URL to an absolute URL.
 * The API may return a root-relative asset path (e.g. "/strokes/...").
 */
export function resolveStrokeAssetUrl(assetUrl: string): string {
  if (/^https?:\/\//i.test(assetUrl)) return assetUrl;

  const apiBase =
    process.env.NEXT_PUBLIC_API_URL || "http://localhost:4000/api/v1";
  try {
    return new URL(assetUrl, apiBase).toString();
  } catch {
    return assetUrl;
  }
}

/**
 * Load immutable stroke data for the character under review so the session
 * can reuse the practice writing canvas (PRD section 16).
 * Stroke assets are immutable, so they are cached for 24 hours.
 */
export function useReviewStrokeData(characterId: string) {
  return useQuery({
    queryKey: [...queryKeys.review.all, "strokeData", characterId] as const,
    queryFn: async (): Promise<CharacterStrokeData> => {
      const metadata = await apiClient.get<ApiSuccess<StrokeDataResponse>>(
        `/characters/${characterId}/stroke-data`,
      );

      const response = await fetch(
        resolveStrokeAssetUrl(metadata.data.assetUrl),
      );
      if (!response.ok) {
        throw new Error(`Stroke asset fetch failed (${response.status})`);
      }

      return (await response.json()) as CharacterStrokeData;
    },
    enabled: Boolean(characterId),
    staleTime: 1000 * 60 * 60 * 24, // 24 hours — stroke data is immutable
    gcTime: 1000 * 60 * 60 * 24 * 7, // 7 days
    retry: 1,
  });
}
