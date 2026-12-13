/**
 * Admin stroke-data API functions (PRD sections 20.9, 21).
 * Extends useAdmin hooks with additional operations needed by the CMS.
 */
import { apiClient } from '@/lib/api/client';
import type {
  ApiSuccess,
  AdminStrokeDataSetSummary,
  StrokeDataPipelineStatus,
} from '@kanjihanzi/shared';

/**
 * POST /admin/stroke-data/:id/reject
 * Reject a stroke set with a reason (PRD 21.6).
 */
export async function rejectStrokeData(
  strokeSetId: string,
  reason: string,
): Promise<ApiSuccess<{ strokeSetId: string; status: StrokeDataPipelineStatus }>> {
  const response = await apiClient.post<
    ApiSuccess<{ strokeSetId: string; status: StrokeDataPipelineStatus }>
  >(`/admin/stroke-data/${strokeSetId}/reject`, { reason });
  return response;
}

/**
 * GET /admin/stroke-data/sources
 * List all dataset sources with license metadata (PRD 21.2).
 */
export async function listDatasetSources(): Promise<ApiSuccess<DatasetSourceSummary[]>> {
  const response = await apiClient.get<ApiSuccess<DatasetSourceSummary[]>>(
    '/admin/stroke-data/sources',
  );
  return response;
}

/**
 * POST /admin/stroke-data/sources
 * Create or update a dataset source record.
 */
export async function createDatasetSource(
  data: CreateDatasetSourceRequest,
): Promise<ApiSuccess<DatasetSourceSummary>> {
  const response = await apiClient.post<ApiSuccess<DatasetSourceSummary>>(
    '/admin/stroke-data/sources',
    data,
  );
  return response;
}

/**
 * GET /admin/stroke-data/:id/versions
 * List all versions of a stroke set (PRD 21.5).
 */
export async function listStrokeSetVersions(
  characterId: string,
  scriptVariant: string,
): Promise<ApiSuccess<StrokeSetVersion[]>> {
  const response = await apiClient.get<ApiSuccess<StrokeSetVersion[]>>(
    `/admin/stroke-data/versions?characterId=${characterId}&scriptVariant=${scriptVariant}`,
  );
  return response;
}

/**
 * GET /admin/stroke-data/:id/geometry
 * Fetch the actual stroke geometry for preview.
 */
export async function getStrokeGeometry(
  strokeSetId: string,
): Promise<ApiSuccess<StrokeGeometryData>> {
  const response = await apiClient.get<ApiSuccess<StrokeGeometryData>>(
    `/admin/stroke-data/${strokeSetId}/geometry`,
  );
  return response;
}

// ---------------------------------------------------------------------------
// Types
// ---------------------------------------------------------------------------

export interface DatasetSourceSummary {
  id: string;
  name: string;
  sourceUrl: string;
  licenseName: string;
  licenseUrl: string;
  copyrightNotice: string;
  version: string;
  importedAt: string;
  strokeSetCount: number;
}

export interface CreateDatasetSourceRequest {
  name: string;
  sourceUrl: string;
  licenseName: string;
  licenseUrl: string;
  copyrightNotice: string;
  version: string;
}

export interface StrokeSetVersion {
  id: string;
  datasetVersion: string;
  qualityStatus: StrokeDataPipelineStatus;
  createdAt: string;
  isCurrent: boolean;
  supersededBy?: string;
}

export interface StrokeGeometryData {
  characterId: string;
  glyph: string;
  strokes: Array<{
    index: number;
    centerline: Array<{ x: number; y: number }>;
    startAnchor: { x: number; y: number };
    endAnchor: { x: number; y: number };
    directionVerified: boolean;
  }>;
  coordinateSystem: { width: number; height: number };
}
