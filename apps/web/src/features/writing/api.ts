/**
 * Data loading and attempt submission for the writing practice workspace
 * (PRD sections 10.5–10.6, 20.4–20.6, 17.12).
 *
 * - Stroke geometry: GET /characters/:id/stroke-data metadata, then the
 *   immutable asset JSON (client-side evaluation needs centerlines).
 * - Character / lesson context for the workspace header (PRD 10.5).
 * - POST /practice/attempts with an Idempotency-Key header for signed-in
 *   learners (PRD 20.6). Guests persist to IndexedDB instead (PRD 23.1).
 */

import { useQuery } from '@tanstack/react-query';
import type {
  ApiSuccess,
  CharacterDetail,
  CharacterStrokeData,
  CreateAttemptRequest,
  CreateAttemptResponse,
  LessonDetail,
  StrokeDataResponse,
} from '@kanjihanzi/shared';
import { createAttemptRequestSchema } from '@kanjihanzi/shared';
import { apiClient } from '@/lib/api/client';
import { queryKeys } from '@/lib/api/hooks/queryKeys';

/**
 * Resolve a stroke asset URL to an absolute URL.
 * The API may return a root-relative asset path (e.g. "/strokes/...").
 * TODO(api): once the CDN serves seed assets, absolute URLs come through
 * unchanged; relative paths resolve against the API origin.
 */
export function resolveStrokeAssetUrl(assetUrl: string): string {
  if (/^https?:\/\//i.test(assetUrl)) return assetUrl;

  const apiBase = process.env.NEXT_PUBLIC_API_URL || 'http://localhost:4000/api/v1';
  try {
    return new URL(assetUrl, apiBase).toString();
  } catch {
    return assetUrl;
  }
}

/**
 * Asset JSON shape accepted from the stroke CDN. Matches the seed layout
 * (packages/stroke-data/seed) and CharacterStrokeData where present.
 */
interface StrokeAssetPayload {
  characterId?: string;
  strokes?: CharacterStrokeData['strokes'];
  strokeCount?: number;
  coordinateSystem?: CharacterStrokeData['coordinateSystem'];
  datasetVersion?: string;
  /** Seed assets carry their own provenance block (source name). */
  source?: { name?: string };
}

function toCharacterStrokeData(
  metadata: StrokeDataResponse,
  asset: StrokeAssetPayload,
): CharacterStrokeData {
  const strokes = asset.strokes ?? [];
  return {
    characterId: metadata.characterId,
    scriptVariant: metadata.scriptVariant,
    writingStandard: metadata.writingStandard,
    datasetVersion: metadata.datasetVersion || asset.datasetVersion || 'unknown',
    coordinateSystem: asset.coordinateSystem ??
      metadata.coordinateSystem ?? { width: 1, height: 1 },
    strokeCount: asset.strokeCount ?? metadata.strokeCount ?? strokes.length,
    strokes,
    // Provenance for the practice-surface badge (API metadata first, seed asset fallback).
    sourceName: metadata.sourceName || asset.source?.name,
    qualityStatus: metadata.qualityStatus,
  };
}

/**
 * Load immutable stroke geometry for the practice canvas (PRD 16.8, 17.12).
 * Stroke assets are immutable, so they are cached for 24 hours.
 */
export function usePracticeStrokeData(characterId: string) {
  return useQuery({
    queryKey: queryKeys.characters.strokeData(characterId),
    queryFn: async (): Promise<CharacterStrokeData> => {
      const metadata = await apiClient.get<ApiSuccess<StrokeDataResponse>>(
        `/characters/${characterId}/stroke-data`,
      );

      const response = await fetch(resolveStrokeAssetUrl(metadata.data.assetUrl));
      if (!response.ok) {
        throw new Error(`Stroke asset fetch failed (${response.status})`);
      }

      const asset = (await response.json()) as StrokeAssetPayload;
      return toCharacterStrokeData(metadata.data, asset);
    },
    enabled: Boolean(characterId),
    staleTime: 1000 * 60 * 60 * 24, // 24 hours — stroke data is immutable
    gcTime: 1000 * 60 * 60 * 24 * 7, // 7 days
    retry: 1,
  });
}

/**
 * Character detail for the workspace header glyph + meaning (PRD 10.5).
 * TODO(api): GET /characters/:id lives in the characters module; until that
 * module ships the query fails soft and the page falls back to stroke-asset
 * metadata only.
 */
export function usePracticeCharacter(characterId: string) {
  return useQuery({
    queryKey: queryKeys.characters.detail(characterId),
    queryFn: async (): Promise<CharacterDetail> => {
      const res = await apiClient.get<ApiSuccess<CharacterDetail>>(
        `/characters/${encodeURIComponent(characterId)}`,
      );
      return res.data;
    },
    enabled: Boolean(characterId),
    retry: false,
    staleTime: 1000 * 60 * 5,
  });
}

/**
 * Lesson context for the header ("Lesson 01 · Character 1/5", PRD 10.5)
 * and Next Character navigation. Enabled only when ?lessonId= is present.
 */
export function usePracticeLesson(lessonId: string | null) {
  return useQuery({
    queryKey: queryKeys.lessons.detail(lessonId ?? ''),
    queryFn: async (): Promise<LessonDetail> => {
      const res = await apiClient.get<ApiSuccess<LessonDetail>>(
        `/lessons/${encodeURIComponent(lessonId as string)}`,
      );
      return res.data;
    },
    enabled: Boolean(lessonId),
    retry: false,
    staleTime: 1000 * 60 * 5,
  });
}

/**
 * Generate a UUID idempotency key for POST /practice/attempts (PRD 20.6).
 * Falls back to a random RFC4122-shaped string where crypto.randomUUID
 * is unavailable.
 */
export function generateIdempotencyKey(): string {
  if (typeof crypto !== 'undefined' && crypto.randomUUID) {
    return crypto.randomUUID();
  }
  return 'xxxxxxxx-xxxx-4xxx-yxxx-xxxxxxxxxxxx'.replace(/[xy]/g, (c) => {
    const r = (Math.random() * 16) | 0;
    const v = c === 'x' ? r : (r & 0x3) | 0x8;
    return v.toString(16);
  });
}

export interface SubmitAttemptResult {
  response: CreateAttemptResponse | null;
  /** True when the attempt was saved on the server. */
  savedOnServer: boolean;
  /** Local-only save message for guests (no server round-trip). */
  localOnly: boolean;
}

/**
 * Validate a payload against the shared Zod contract before sending
 * (PRD 20.6 server validation rules mirrored client-side).
 */
export function parseAttemptRequest(payload: CreateAttemptRequest): CreateAttemptRequest {
  const parsed = createAttemptRequestSchema.safeParse(payload);
  if (!parsed.success) {
    const first = parsed.error.issues[0];
    throw new Error(
      first
        ? `Invalid attempt payload (${first.path.join('.')}: ${first.message})`
        : 'Invalid attempt payload',
    );
  }
  return parsed.data;
}

/**
 * POST /practice/attempts with a matching Idempotency-Key header.
 * Caller must be authenticated (SessionGuard on the route); guests should
 * use the IndexedDB guest store instead (PRD 23.1).
 */
export async function submitPracticeAttempt(
  payload: CreateAttemptRequest,
): Promise<CreateAttemptResponse> {
  const validated = parseAttemptRequest(payload);
  const res = await apiClient.post<ApiSuccess<CreateAttemptResponse>>(
    '/practice/attempts',
    validated,
    {
      headers: {
        'Idempotency-Key': validated.idempotencyKey,
      },
    },
  );
  return res.data;
}
