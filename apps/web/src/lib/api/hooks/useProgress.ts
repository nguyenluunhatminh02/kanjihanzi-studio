import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { apiClient } from '../client';
import { queryKeys } from './queryKeys';
import type {
  ApiSuccess,
  ProgressSummary,
  TrackProgress,
  CharacterProgress,
  ListCharacterProgressQuery,
  LessonCompletion,
  SyncProgressRequest,
  SyncProgressResponse,
} from '@kanjihanzi/shared';

export function useProgressSummary() {
  return useQuery({
    queryKey: queryKeys.progress.summary(),
    queryFn: () => apiClient.get<ApiSuccess<ProgressSummary>>('/progress/summary'),
    select: (data) => data.data,
  });
}

export function useTrackProgress(trackId: string) {
  return useQuery({
    queryKey: queryKeys.progress.tracks(trackId),
    queryFn: () =>
      apiClient.get<ApiSuccess<TrackProgress>>(`/progress/tracks/${trackId}`),
    select: (data) => data.data,
    enabled: !!trackId,
  });
}

export function useCharacterProgress(filters: ListCharacterProgressQuery = {}) {
  return useQuery({
    queryKey: queryKeys.progress.characters(filters),
    queryFn: async () => {
      const params = new URLSearchParams();
      if (filters.status) params.set('status', filters.status);
      if (filters.language) params.set('language', filters.language);
      if (filters.limit) params.set('limit', String(filters.limit));
      if (filters.cursor) params.set('cursor', filters.cursor);

      const response = await apiClient.get<ApiSuccess<CharacterProgress[]>>(
        `/progress/characters?${params.toString()}`
      );
      return response.data;
    },
  });
}

export function useLessonCompletions() {
  return useQuery({
    queryKey: queryKeys.progress.lessons(),
    queryFn: () =>
      apiClient.get<ApiSuccess<LessonCompletion[]>>('/progress/lessons'),
    select: (data) => data.data,
  });
}

export function useSyncProgress() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: (data: SyncProgressRequest) =>
      apiClient.post<ApiSuccess<SyncProgressResponse>>('/progress/sync', data),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: queryKeys.progress.all });
      queryClient.invalidateQueries({ queryKey: queryKeys.review.all });
    },
  });
}
