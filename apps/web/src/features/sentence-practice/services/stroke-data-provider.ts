/**
 * StrokeDataProvider: client abstraction for fetching stroke data
 * for sentence practice characters.
 *
 * Provides interface-like functions:
 * - supports(character, language, scriptVariant): checks if stroke data is available
 * - getStrokeData(characterId): fetches and caches stroke data
 *
 * Implementation:
 * - Calls GET /characters/:id/stroke-data when characterId is known
 * - Maps response to CharacterStrokeData
 * - Caches in Map by characterId
 * - Returns null when missing
 */

import type {
  CharacterStrokeData,
  LanguageCode,
  ScriptVariant,
  StrokeDataResponse,
} from '@kanjihanzi/shared';
import { apiClient } from '@/lib/api/client';

/**
 * Cache for stroke data by characterId.
 * Using a Map for O(1) lookups and to persist across calls within the same session.
 */
const strokeDataCache = new Map<string, CharacterStrokeData | null>();

/**
 * Resolve a stroke asset URL to an absolute URL.
 * The API may return a root-relative asset path (e.g. "/strokes/...").
 */
function resolveStrokeAssetUrl(assetUrl: string): string {
  if (/^https?:\/\//i.test(assetUrl)) return assetUrl;

  const apiBase = process.env.NEXT_PUBLIC_API_URL || 'http://localhost:4000/api/v1';
  try {
    return new URL(assetUrl, apiBase).toString();
  } catch {
    return assetUrl;
  }
}

/**
 * Asset JSON shape accepted from the stroke CDN.
 */
interface StrokeAssetPayload {
  characterId?: string;
  strokes?: CharacterStrokeData['strokes'];
  strokeCount?: number;
  coordinateSystem?: CharacterStrokeData['coordinateSystem'];
  datasetVersion?: string;
  source?: { name?: string };
}

/**
 * Map API response + asset payload to CharacterStrokeData.
 */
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
    sourceName: metadata.sourceName || asset.source?.name,
    qualityStatus: metadata.qualityStatus,
  };
}

/**
 * Check if stroke data is supported for a given character.
 * This is a lightweight check that doesn't fetch data.
 *
 * @param character - The character glyph (e.g. "日")
 * @param language - Language code ("ja" | "zh")
 * @param scriptVariant - Script variant (e.g. "JAPANESE_KANJI")
 * @returns true if the character is likely to have stroke data
 */
export function supports(
  character: string,
  language: LanguageCode,
  scriptVariant: ScriptVariant,
): boolean {
  // For now, we assume all characters in supported languages/scripts
  // may have stroke data. The actual availability is determined by
  // getStrokeData() which returns null if not found.
  // This function can be extended with a local lookup table if needed.
  return Boolean(character && language && scriptVariant);
}

/**
 * Fetch stroke data for a character by ID.
 * Returns cached data if available, otherwise fetches from API.
 *
 * @param characterId - The character's database ID
 * @returns CharacterStrokeData or null if not available
 */
export async function getStrokeData(characterId: string): Promise<CharacterStrokeData | null> {
  // Check cache first
  if (strokeDataCache.has(characterId)) {
    return strokeDataCache.get(characterId) ?? null;
  }

  try {
    // Fetch stroke data metadata from API
    const metadata = await apiClient.get<{ data: StrokeDataResponse }>(
      `/characters/${characterId}/stroke-data`,
    );

    // Fetch the actual stroke asset
    const response = await fetch(resolveStrokeAssetUrl(metadata.data.assetUrl));
    if (!response.ok) {
      throw new Error(`Stroke asset fetch failed (${response.status})`);
    }

    const asset = (await response.json()) as StrokeAssetPayload;
    const strokeData = toCharacterStrokeData(metadata.data, asset);

    // Cache the result
    strokeDataCache.set(characterId, strokeData);
    return strokeData;
  } catch (error) {
    // Cache the null result to avoid repeated failed fetches
    strokeDataCache.set(characterId, null);
    return null;
  }
}

/**
 * Clear the stroke data cache.
 * Useful for testing or when stroke data is updated.
 */
export function clearStrokeDataCache(): void {
  strokeDataCache.clear();
}

/**
 * Get the current cache size (for debugging/testing).
 */
export function getStrokeDataCacheSize(): number {
  return strokeDataCache.size;
}
