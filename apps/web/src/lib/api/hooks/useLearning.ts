import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { apiClient } from '../client';
import { queryKeys } from './queryKeys';
import type {
  ApiSuccess,
  TrackSummary,
  ListTracksQuery,
  LevelSummary,
  LessonSummary,
  LessonDetail,
  CompleteLessonResponse,
} from '@kanjihanzi/shared';

export function useTracks(filters?: ListTracksQuery) {
  return useQuery({
    queryKey: queryKeys.tracks.list(filters || {}),
    queryFn: () => {
      const params = new URLSearchParams();
      if (filters?.language) params.set('language', filters.language);
      const qs = params.toString();
      return apiClient.get<ApiSuccess<TrackSummary[]>>(`/tracks${qs ? `?${qs}` : ''}`);
    },
    select: (data) => data.data,
  });
}

export function useLevels(trackId: string) {
  return useQuery({
    queryKey: queryKeys.levels.list(trackId),
    queryFn: () => apiClient.get<ApiSuccess<LevelSummary[]>>(`/tracks/${trackId}/levels`),
    select: (data) => data.data,
    enabled: !!trackId,
  });
}

export function useLessons(levelId: string) {
  return useQuery({
    queryKey: queryKeys.lessons.list(levelId),
    queryFn: () => apiClient.get<ApiSuccess<LessonSummary[]>>(`/levels/${levelId}/lessons`),
    select: (data) => data.data,
    enabled: !!levelId,
  });
}

export function useLesson(lessonId: string) {
  return useQuery({
    queryKey: queryKeys.lessons.detail(lessonId),
    queryFn: () => apiClient.get<ApiSuccess<LessonDetail>>(`/lessons/${lessonId}`),
    select: (data) => data.data,
    enabled: !!lessonId,
  });
}

/**
 * POST /lessons/:id/complete — mark a published lesson complete (auth required).
 * Idempotent on the API side; invalidates progress so lesson lists update.
 */
export function useCompleteLesson() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: (lessonId: string) =>
      apiClient.post<ApiSuccess<CompleteLessonResponse>>(
        `/lessons/${encodeURIComponent(lessonId)}/complete`,
      ),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: queryKeys.progress.all });
    },
  });
}
