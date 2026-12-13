/**
 * TanStack Query hooks for admin stroke-data CMS (PRD 21).
 */
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import type { QueryKey } from '@tanstack/react-query';
import { queryKeys } from '@/lib/api/hooks/queryKeys';

/** Extend the admin key namespace without widening the shared tuple type. */
function adminKey(...parts: string[]): QueryKey {
  return [...queryKeys.admin.all, ...parts];
}
import {
  rejectStrokeData,
  listDatasetSources,
  createDatasetSource,
  listStrokeSetVersions,
  getStrokeGeometry,
  type CreateDatasetSourceRequest,
} from '../api';

/**
 * Reject a stroke set with a reason.
 */
export function useRejectStrokeData(strokeSetId: string) {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: (reason: string) => rejectStrokeData(strokeSetId, reason),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: queryKeys.admin.strokeData() });
      queryClient.invalidateQueries({
        queryKey: queryKeys.admin.strokeDataList({}),
      });
    },
  });
}

/**
 * List all dataset sources with license metadata.
 */
export function useDatasetSources() {
  return useQuery({
    queryKey: adminKey('datasetSources'),
    queryFn: async () => {
      const response = await listDatasetSources();
      return response.data;
    },
    staleTime: 60_000,
  });
}

/**
 * Create a new dataset source.
 */
export function useCreateDatasetSource() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: (data: CreateDatasetSourceRequest) => createDatasetSource(data),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: adminKey('datasetSources') });
    },
  });
}

/**
 * List all versions of a stroke set for a character.
 */
export function useStrokeSetVersions(
  characterId: string,
  scriptVariant: string
) {
  return useQuery({
    queryKey: adminKey('versions', characterId, scriptVariant),
    queryFn: async () => {
      const response = await listStrokeSetVersions(characterId, scriptVariant);
      return response.data;
    },
    enabled: !!characterId && !!scriptVariant,
    staleTime: 30_000,
  });
}

/**
 * Fetch stroke geometry for preview.
 */
export function useStrokeGeometry(strokeSetId: string) {
  return useQuery({
    queryKey: adminKey('geometry', strokeSetId),
    queryFn: async () => {
      const response = await getStrokeGeometry(strokeSetId);
      return response.data;
    },
    enabled: !!strokeSetId,
    staleTime: 60_000 * 5, // 5 minutes
  });
}
