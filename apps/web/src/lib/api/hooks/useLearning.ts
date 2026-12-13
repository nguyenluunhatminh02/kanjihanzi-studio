import { useQuery } from '@tanstack/react-query';
import { apiClient } from '../client';
import { queryKeys } from './queryKeys';
import type {
  ApiSuccess,
  TrackSummary,
  ListTracksQuery,
  LevelSummary,
  LessonSummary,
  LessonDetail,
} from '@kanjihanzi/shared';

export function useTracks(filters?: ListTracksQuery) {
  return useQuery({
    queryKey: queryKeys.tracks.list(filters || {}),
    queryFn: () =>
      apiClient.get<ApiSuccess<TrackSummary[]>>('/tracks', {
        // TODO: Add query params serialization
      }),
    select: (data) => data.data,
  });
}

export function useLevels(trackId: string) {
  return useQuery({
    queryKey: queryKeys.levels.list(trackId),
    queryFn: () =>
      apiClient.get<ApiSuccess<LevelSummary[]>>(`/tracks/${trackId}/levels`),
    select: (data) => data.data,
    enabled: !!trackId,
  });
}

export function useLessons(levelId: string) {
  return useQuery({
    queryKey: queryKeys.lessons.list(levelId),
    queryFn: () =>
      apiClient.get<ApiSuccess<LessonSummary[]>>(`/levels/${levelId}/lessons`),
    select: (data) => data.data,
    enabled: !!levelId,
  });
}

export function useLesson(lessonId: string) {
  return useQuery({
    queryKey: queryKeys.lessons.detail(lessonId),
    queryFn: () =>
      apiClient.get<ApiSuccess<LessonDetail>>(`/lessons/${lessonId}`),
    select: (data) => data.data,
    enabled: !!lessonId,
  });
}
