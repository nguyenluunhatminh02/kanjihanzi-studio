import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { apiClient } from '../client';
import { queryKeys } from './queryKeys';
import type {
  ApiSuccess,
  PaginatedApiSuccess,
  CreateAttemptRequest,
  CreateAttemptResponse,
  PracticeAttemptRecord,
  AttemptDetail,
  ListAttemptsQuery,
  CharacterAttemptHistory,
} from '@kanjihanzi/shared';

/** Generate a unique idempotency key for practice attempts */
export function generateIdempotencyKey(): string {
  return `${Date.now()}-${Math.random().toString(36).substring(2, 15)}`;
}

export function useAttempts(filters: ListAttemptsQuery = {}) {
  return useQuery({
    queryKey: queryKeys.practice.attempts(filters),
    queryFn: async () => {
      const params = new URLSearchParams();
      if (filters.characterId) params.set('characterId', filters.characterId);
      if (filters.lessonId) params.set('lessonId', filters.lessonId);
      if (filters.mode) params.set('mode', filters.mode);
      if (filters.limit) params.set('limit', String(filters.limit));
      if (filters.cursor) params.set('cursor', filters.cursor);

      const response = await apiClient.get<PaginatedApiSuccess<PracticeAttemptRecord>>(
        `/practice/attempts?${params.toString()}`
      );
      return response;
    },
    select: (data) => data.data,
  });
}

export function useAttemptDetail(attemptId: string) {
  return useQuery({
    queryKey: queryKeys.practice.attemptDetail(attemptId),
    queryFn: () =>
      apiClient.get<ApiSuccess<AttemptDetail>>(`/practice/attempts/${attemptId}`),
    select: (data) => data.data,
    enabled: !!attemptId,
  });
}

export function useCharacterAttemptHistory(characterId: string) {
  return useQuery({
    queryKey: queryKeys.practice.characterHistory(characterId),
    queryFn: () =>
      apiClient.get<ApiSuccess<CharacterAttemptHistory>>(
        `/practice/characters/${characterId}/history`
      ),
    select: (data) => data.data,
    enabled: !!characterId,
  });
}

export function useSubmitAttempt() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: async (data: Omit<CreateAttemptRequest, 'idempotencyKey'>) => {
      const idempotencyKey = generateIdempotencyKey();
      const payload = { ...data, idempotencyKey };

      return apiClient.post<ApiSuccess<CreateAttemptResponse>>(
        '/practice/attempts',
        payload,
        {
          headers: {
            'Idempotency-Key': idempotencyKey,
          },
        }
      );
    },
    onSuccess: (response, variables) => {
      // Invalidate related queries
      queryClient.invalidateQueries({
        queryKey: queryKeys.practice.attempts({ characterId: variables.characterId }),
      });
      queryClient.invalidateQueries({
        queryKey: queryKeys.practice.characterHistory(variables.characterId),
      });
      queryClient.invalidateQueries({ queryKey: queryKeys.progress.all });
      queryClient.invalidateQueries({ queryKey: queryKeys.review.all });
    },
  });
}
