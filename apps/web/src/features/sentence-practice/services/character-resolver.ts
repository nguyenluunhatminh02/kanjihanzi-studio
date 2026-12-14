/**
 * CharacterResolver: batch-fetch character metadata for sentence practice.
 *
 * Given analysis characters from the API (which may have characterId),
 * this module fetches detailed metadata (readings, meanings) for display.
 *
 * Strategy:
 * - Prefer single list query if API supports it (not currently available)
 * - Fall back to N+1 for first 50 characters max to avoid excessive requests
 * - Cache results by characterId; only definitive 404/missing is cached as
 *   null — network errors must not poison the cache (F-11).
 */

import type { CharacterDetail, LanguageCode, ScriptVariant } from '@kanjihanzi/shared';
import { apiClient, ApiClientError } from '@/lib/api/client';
import type { SentenceAnalysisCharacter } from '@kanjihanzi/shared';

/**
 * Cache for character details by characterId.
 */
const characterCache = new Map<string, CharacterDetail | null>();

/**
 * Maximum number of characters to fetch in batch to avoid N+1 explosion.
 */
const MAX_BATCH_SIZE = 50;

/**
 * Resolved character with metadata for display.
 */
export interface ResolvedCharacter {
  characterId: string;
  glyph: string;
  readings: CharacterDetail['readings'];
  meanings: CharacterDetail['meanings'];
  strokeCount?: number;
}

/**
 * Fetch character detail by ID.
 * Returns cached data if available.
 *
 * Caching rules (F-11):
 * - Success → cache the detail.
 * - Definitive 404 → cache null (character truly missing).
 * - Network / 5xx / other errors → do NOT cache; next call retries.
 *
 * @param characterId - The character's database ID
 * @returns CharacterDetail or null if not found
 */
export async function fetchCharacterDetail(characterId: string): Promise<CharacterDetail | null> {
  if (characterCache.has(characterId)) {
    return characterCache.get(characterId) ?? null;
  }

  try {
    const res = await apiClient.get<{ data: CharacterDetail }>(
      `/characters/${encodeURIComponent(characterId)}`,
    );
    const detail = res.data ?? null;
    characterCache.set(characterId, detail);
    return detail;
  } catch (error) {
    // Only a definitive 404 is a stable "missing" answer — cache it.
    // Anything else (fetch TypeError, 5xx, timeout) must not poison the cache.
    if (error instanceof ApiClientError && error.statusCode === 404) {
      characterCache.set(characterId, null);
      return null;
    }
    // Drop any stale entry so a later call retries cleanly.
    characterCache.delete(characterId);
    return null;
  }
}

/**
 * Batch-resolve character metadata for a list of analysis characters.
 * Fetches up to MAX_BATCH_SIZE characters to avoid excessive API calls.
 *
 * @param characters - Array of SentenceAnalysisCharacter from the analyze endpoint
 * @returns Map of characterId to ResolvedCharacter
 */
export async function resolveCharacters(
  characters: SentenceAnalysisCharacter[],
): Promise<Map<string, ResolvedCharacter>> {
  const resolved = new Map<string, ResolvedCharacter>();

  // Filter to characters with characterId and limit to MAX_BATCH_SIZE
  const withIds = characters.filter((c) => c.characterId).slice(0, MAX_BATCH_SIZE);

  // Fetch details for each character (could be optimized with a batch endpoint)
  const fetchPromises = withIds.map(async (char) => {
    if (!char.characterId) return;

    const detail = await fetchCharacterDetail(char.characterId);
    if (detail) {
      resolved.set(char.characterId, {
        characterId: char.characterId,
        glyph: char.character,
        readings: detail.readings,
        meanings: detail.meanings,
        strokeCount: char.strokeCount,
      });
    }
  });

  await Promise.all(fetchPromises);
  return resolved;
}

/**
 * Get a single resolved character by ID.
 *
 * @param characterId - The character's database ID
 * @param glyph - The character glyph for fallback
 * @returns ResolvedCharacter or null
 */
export async function resolveCharacter(
  characterId: string,
  glyph: string,
): Promise<ResolvedCharacter | null> {
  const detail = await fetchCharacterDetail(characterId);
  if (!detail) return null;

  return {
    characterId,
    glyph,
    readings: detail.readings,
    meanings: detail.meanings,
    strokeCount: detail.strokeCount,
  };
}

/**
 * Clear the character cache.
 * Useful for testing or when character data is updated.
 */
export function clearCharacterCache(): void {
  characterCache.clear();
}

/**
 * Get the current cache size (for debugging/testing).
 */
export function getCharacterCacheSize(): number {
  return characterCache.size;
}
