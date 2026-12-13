import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { apiClient } from '../client';
import { queryKeys } from './queryKeys';
import type {
  ApiSuccess,
  PaginatedApiSuccess,
  CreateCharacterRequest,
  UpdateCharacterRequest,
  CreateLessonRequest,
  UpdateLessonRequest,
  ImportStrokeDataRequest,
  ValidateStrokeDataResponse,
  PublishStrokeDataResponse,
  CharacterSummary,
  LessonDetail,
  AdminCharacterSummary,
  AdminCharacterDetail,
  ListAdminCharactersQuery,
  AdminLessonSummary,
  AdminLessonDetail,
  ListAdminLessonsQuery,
  AdminStrokeDataSetSummary,
  ListAdminStrokeDataQuery,
  AdminUserSummary,
  ListAdminUsersQuery,
  UpdateAdminUserRequest,
  AdminAuditEntry,
  ListAdminAuditQuery,
  AnalyticsSummaryResponse,
} from '@kanjihanzi/shared';

/* -------------------------------------------------------------------------- */
/*  Mutations (PRD 20.9)                                                      */
/* -------------------------------------------------------------------------- */

export function useCreateCharacter() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: (data: CreateCharacterRequest) =>
      apiClient.post<ApiSuccess<CharacterSummary>>('/admin/characters', data),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: queryKeys.characters.all });
      queryClient.invalidateQueries({ queryKey: queryKeys.admin.characters() });
    },
  });
}

export function useUpdateCharacter(characterId: string) {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: (data: UpdateCharacterRequest) =>
      apiClient.patch<ApiSuccess<CharacterSummary>>(
        `/admin/characters/${characterId}`,
        data
      ),
    onSuccess: () => {
      queryClient.invalidateQueries({
        queryKey: queryKeys.characters.detail(characterId),
      });
      queryClient.invalidateQueries({ queryKey: queryKeys.characters.all });
      queryClient.invalidateQueries({ queryKey: queryKeys.admin.characters() });
      queryClient.invalidateQueries({
        queryKey: queryKeys.admin.characterDetail(characterId),
      });
    },
  });
}

export function useCreateLesson() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: (data: CreateLessonRequest) =>
      apiClient.post<ApiSuccess<LessonDetail>>('/admin/lessons', data),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: queryKeys.lessons.all });
      queryClient.invalidateQueries({ queryKey: queryKeys.admin.lessons() });
    },
  });
}

export function useUpdateLesson(lessonId: string) {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: (data: UpdateLessonRequest) =>
      apiClient.patch<ApiSuccess<LessonDetail>>(`/admin/lessons/${lessonId}`, data),
    onSuccess: () => {
      queryClient.invalidateQueries({
        queryKey: queryKeys.lessons.detail(lessonId),
      });
      queryClient.invalidateQueries({ queryKey: queryKeys.lessons.all });
      queryClient.invalidateQueries({ queryKey: queryKeys.admin.lessons() });
      queryClient.invalidateQueries({
        queryKey: queryKeys.admin.lessonDetail(lessonId),
      });
    },
  });
}

export function useImportStrokeData() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: (data: ImportStrokeDataRequest) =>
      apiClient.post<ApiSuccess<{ strokeSetId: string }>>(
        '/admin/stroke-data/import',
        data
      ),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: queryKeys.characters.all });
      queryClient.invalidateQueries({ queryKey: queryKeys.admin.strokeData() });
    },
  });
}

export function useValidateStrokeData(strokeSetId: string) {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: () =>
      apiClient.post<ApiSuccess<ValidateStrokeDataResponse>>(
        `/admin/stroke-data/${strokeSetId}/validate`
      ),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: queryKeys.admin.strokeData() });
    },
  });
}

export function usePublishStrokeData(strokeSetId: string) {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: () =>
      apiClient.post<ApiSuccess<PublishStrokeDataResponse>>(
        `/admin/stroke-data/${strokeSetId}/publish`
      ),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: queryKeys.characters.all });
      queryClient.invalidateQueries({ queryKey: queryKeys.admin.strokeData() });
    },
  });
}

/**
 * PATCH /admin/users/:id — change a user's role and/or status
 * (PRD 22.2 roles, 29.3 audit). The API must enforce AdminGuard and
 * append an audit entry server-side.
 */
export function useUpdateAdminUser() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: ({
      userId,
      data,
    }: {
      userId: string;
      data: UpdateAdminUserRequest;
    }) =>
      apiClient.patch<ApiSuccess<AdminUserSummary>>(
        `/admin/users/${userId}`,
        data
      ),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: queryKeys.admin.users() });
      queryClient.invalidateQueries({ queryKey: queryKeys.admin.audit() });
    },
  });
}

/* -------------------------------------------------------------------------- */
/*  List queries for admin pages (PRD 29.1, 29.3, 25.3)                       */
/*                                                                            */
/*  These endpoints may not yet be implemented on the API side; the pages     */
/*  render graceful fallback UI when the request fails.                       */
/* -------------------------------------------------------------------------- */

const DEFAULT_LIMIT = 20;

function serializeParams(
  filters: Record<string, unknown> | undefined,
  allowed: string[]
): URLSearchParams {
  const params = new URLSearchParams();
  if (!filters) return params;
  for (const key of allowed) {
    const value = filters[key];
    if (value !== undefined && value !== null && value !== '') {
      params.set(key, String(value));
    }
  }
  return params;
}

/** GET /admin/characters — admin character list with internal status. */
export function useAdminCharacters(
  filters: ListAdminCharactersQuery = {}
) {
  return useQuery({
    queryKey: queryKeys.admin.characterList(filters),
    queryFn: async () => {
      const params = serializeParams(filters as Record<string, unknown>, [
        'language',
        'scriptVariant',
        'status',
        'q',
        'cursor',
      ]);
      params.set('limit', String(filters.limit ?? DEFAULT_LIMIT));
      const response = await apiClient.get<
        PaginatedApiSuccess<AdminCharacterSummary>
      >(`/admin/characters?${params.toString()}`);
      return response.data;
    },
    staleTime: 30_000,
  });
}

/** GET /admin/characters/:id — full admin character payload for edit forms. */
export function useAdminCharacter(characterId: string) {
  return useQuery({
    queryKey: queryKeys.admin.characterDetail(characterId),
    queryFn: async () => {
      const response = await apiClient.get<ApiSuccess<AdminCharacterDetail>>(
        `/admin/characters/${characterId}`,
      );
      return response.data;
    },
    enabled: !!characterId,
    staleTime: 15_000,
  });
}

/** GET /admin/lessons — admin lesson list including drafts. */
export function useAdminLessons(filters: ListAdminLessonsQuery = {}) {
  return useQuery({
    queryKey: queryKeys.admin.lessonList(filters),
    queryFn: async () => {
      const params = serializeParams(filters as Record<string, unknown>, [
        'levelId',
        'trackId',
        'status',
        'q',
        'cursor',
      ]);
      params.set('limit', String(filters.limit ?? DEFAULT_LIMIT));
      const response = await apiClient.get<
        PaginatedApiSuccess<AdminLessonSummary>
      >(`/admin/lessons?${params.toString()}`);
      return response.data;
    },
    staleTime: 30_000,
  });
}

/** GET /admin/lessons/:id — admin lesson detail with ordered characters. */
export function useAdminLesson(lessonId: string) {
  return useQuery({
    queryKey: queryKeys.admin.lessonDetail(lessonId),
    queryFn: async () => {
      const response = await apiClient.get<ApiSuccess<AdminLessonDetail>>(
        `/admin/lessons/${lessonId}`,
      );
      return response.data;
    },
    enabled: !!lessonId,
    staleTime: 15_000,
  });
}

/** GET /admin/stroke-data — stroke-data pipeline list. */
export function useAdminStrokeData(
  filters: ListAdminStrokeDataQuery = {}
) {
  return useQuery({
    queryKey: queryKeys.admin.strokeDataList(filters),
    queryFn: async () => {
      const params = serializeParams(filters as Record<string, unknown>, [
        'status',
        'scriptVariant',
        'q',
        'cursor',
      ]);
      params.set('limit', String(filters.limit ?? DEFAULT_LIMIT));
      const response = await apiClient.get<
        PaginatedApiSuccess<AdminStrokeDataSetSummary>
      >(`/admin/stroke-data?${params.toString()}`);
      return response.data;
    },
    staleTime: 30_000,
  });
}

/** GET /admin/users — user account list (paginated). */
export function useAdminUsers(filters: ListAdminUsersQuery = {}) {
  return useQuery({
    queryKey: queryKeys.admin.userList(filters),
    queryFn: async () => {
      const params = serializeParams(filters as Record<string, unknown>, [
        'role',
        'status',
        'q',
        'cursor',
      ]);
      params.set('limit', String(filters.limit ?? DEFAULT_LIMIT));
      const response = await apiClient.get<
        PaginatedApiSuccess<AdminUserSummary>
      >(`/admin/users?${params.toString()}`);
      return response;
    },
    staleTime: 30_000,
  });
}

/** GET /admin/analytics/summary — daily event counts (PRD 25.3). */
export function useAdminAnalytics(
  filters: { from?: string; to?: string; eventName?: string } = {},
  options: { enabled?: boolean } = {}
) {
  return useQuery({
    queryKey: queryKeys.admin.analyticsSummary(filters),
    queryFn: async () => {
      const params = serializeParams(filters as Record<string, unknown>, [
        'from',
        'to',
        'eventName',
      ]);
      const response = await apiClient.get<
        ApiSuccess<AnalyticsSummaryResponse>
      >(`/admin/analytics/summary?${params.toString()}`);
      return response.data;
    },
    staleTime: 60_000,
    enabled: options.enabled ?? true,
  });
}

/** GET /admin/audit — admin audit log (PRD 29.3, paginated). */
export function useAdminAuditLog(filters: ListAdminAuditQuery = {}) {
  return useQuery({
    queryKey: queryKeys.admin.auditList(filters),
    queryFn: async () => {
      const params = serializeParams(filters as Record<string, unknown>, [
        'action',
        'entityType',
        'adminUserId',
        'cursor',
      ]);
      params.set('limit', String(filters.limit ?? DEFAULT_LIMIT));
      const response = await apiClient.get<
        PaginatedApiSuccess<AdminAuditEntry>
      >(`/admin/audit?${params.toString()}`);
      return response;
    },
    staleTime: 30_000,
  });
}
