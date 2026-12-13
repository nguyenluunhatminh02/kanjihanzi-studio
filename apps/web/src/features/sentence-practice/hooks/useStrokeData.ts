/**
 * React hook for fetching stroke data in sentence practice context.
 * Wraps the StrokeDataProvider service with React Query integration.
 */

import { useQuery } from '@tanstack/react-query';
import { getStrokeData, supports } from '../services/stroke-data-provider';
import type { LanguageCode, ScriptVariant } from '@kanjihanzi/shared';

/**
 * Hook to fetch stroke data for a character in sentence practice.
 * Uses the StrokeDataProvider service with caching.
 *
 * @param characterId - The character's database ID (optional)
 * @param character - The character glyph (for supports check)
 * @param language - Language code
 * @param scriptVariant - Script variant
 * @returns Query result with stroke data or null
 */
export function useStrokeData(
  characterId: string | null | undefined,
  character: string,
  language: LanguageCode,
  scriptVariant: ScriptVariant,
) {
  const isSupported = supports(character, language, scriptVariant);

  return useQuery({
    queryKey: ['sentence-stroke-data', characterId],
    queryFn: () => {
      if (!characterId) return Promise.resolve(null);
      return getStrokeData(characterId);
    },
    enabled: Boolean(characterId) && isSupported,
    staleTime: 1000 * 60 * 60 * 24, // 24 hours - stroke data is immutable
    gcTime: 1000 * 60 * 60 * 24 * 7, // 7 days
    retry: 1,
  });
}

/**
 * Hook to check if stroke data is supported for a character.
 * Lightweight check without fetching.
 */
export function useStrokeDataSupport(
  character: string,
  language: LanguageCode,
  scriptVariant: ScriptVariant,
) {
  return supports(character, language, scriptVariant);
}
