import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { apiClient } from '../client';
import { queryKeys } from './queryKeys';
import type {
  ApiSuccess,
  PaginatedApiSuccess,
  ReviewDueItem,
  ListReviewDueQuery,
  CompleteReviewRequest,
  CompleteReviewResponse,
  ReviewStats,
} from '@kanjihanzi/shared';

export function useReviewDue(filters: ListReviewDueQuery = {}) {
  return useQuery({
    queryKey: queryKeys.review.due(filters),
    queryFn: async () => {
      const params = new URLSearchParams();
      if (filters.language) params.set('language', filters.language);
      if (filters.limit) params.set('limit', String(filters.limit));
      if (filters.cursor) params.set('cursor', filters.cursor);

      const response = await apiClient.get<PaginatedApiSuccess<ReviewDueItem>>(
        `/review/due?${params.toString()}`,
      );
      return response;
    },
    select: (data) => data.data,
  });
}

export function useReviewStats() {
  return useQuery({
    queryKey: queryKeys.review.stats(),
    queryFn: () => apiClient.get<ApiSuccess<ReviewStats>>('/review/stats'),
    select: (data) => data.data,
  });
}

export function useCompleteReview() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: (data: CompleteReviewRequest) =>
      apiClient.post<ApiSuccess<CompleteReviewResponse>>('/review/complete', data),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: queryKeys.review.all });
      queryClient.invalidateQueries({ queryKey: queryKeys.progress.all });
    },
  });
}
