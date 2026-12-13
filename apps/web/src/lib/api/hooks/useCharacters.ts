import { useQuery, useInfiniteQuery } from '@tanstack/react-query';
import { apiClient } from '../client';
import { queryKeys } from './queryKeys';
import type {
  ApiSuccess,
  PaginatedApiSuccess,
  CharacterSummary,
  CharacterDetail,
  ListCharactersQuery,
  StrokeDataResponse,
} from '@kanjihanzi/shared';

const DEFAULT_LIMIT = 20;

export function useCharacters(filters: ListCharactersQuery = {}) {
  return useInfiniteQuery({
    queryKey: queryKeys.characters.infiniteList(filters),
    queryFn: async ({ pageParam }) => {
      const params = new URLSearchParams();
      if (filters.language) params.set('language', filters.language);
      if (filters.level) params.set('level', filters.level);
      if (filters.q) params.set('q', filters.q);
      params.set('limit', String(filters.limit || DEFAULT_LIMIT));
      if (pageParam) params.set('cursor', pageParam);

      const response = await apiClient.get<PaginatedApiSuccess<CharacterSummary>>(
        `/characters?${params.toString()}`
      );
      return response;
    },
    initialPageParam: undefined as string | undefined,
    getNextPageParam: (lastPage) => lastPage.page.nextCursor,
  });
}

export function useCharacter(characterId: string) {
  return useQuery({
    queryKey: queryKeys.characters.detail(characterId),
    queryFn: () =>
      apiClient.get<ApiSuccess<CharacterDetail>>(`/characters/${characterId}`),
    select: (data) => data.data,
    enabled: !!characterId,
  });
}

export function useStrokeData(characterId: string) {
  return useQuery({
    queryKey: queryKeys.characters.strokeData(characterId),
    queryFn: async () => {
      // First get the stroke data metadata
      const metadata = await apiClient.get<ApiSuccess<StrokeDataResponse>>(
        `/stroke-data/characters/${characterId}`
      );

      // Then fetch the actual stroke data from the asset URL
      const assetResponse = await fetch(metadata.data.assetUrl);
      if (!assetResponse.ok) {
        throw new Error('Failed to fetch stroke data asset');
      }

      const strokeData = await assetResponse.json();

      return {
        metadata: metadata.data,
        strokeData,
      };
    },
    enabled: !!characterId,
    staleTime: 1000 * 60 * 60 * 24, // 24 hours - stroke data is immutable
    gcTime: 1000 * 60 * 60 * 24 * 7, // 7 days
  });
}
