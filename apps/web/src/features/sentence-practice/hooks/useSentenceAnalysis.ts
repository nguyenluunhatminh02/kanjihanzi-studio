/**
 * Hook for analyzing sentences and managing session state.
 * Handles the analyze flow with loading, error, and success states.
 */

import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useCallback, useEffect } from 'react';
import { analyzeSentence, getSentenceSession } from '../services/sentence-api';
import type { AnalyzeSentenceRequest } from '../types';

/** Query key factory for sentence practice. */
export const sentencePracticeKeys = {
  all: ['sentence-practice'] as const,
  session: (sessionId: string) => [...sentencePracticeKeys.all, 'session', sessionId] as const,
  sessions: () => [...sentencePracticeKeys.all, 'sessions'] as const,
};

/**
 * Mutation hook for analyzing a sentence.
 * Returns the mutation state and trigger function.
 */
export function useAnalyzeSentence() {
  const queryClient = useQueryClient();

  const mutation = useMutation({
    mutationFn: analyzeSentence,
    // AnalyzeSentenceResponse does not echo language/scriptVariant, so thread
    // the actual values from the request the user submitted (TanStack Query v5).
    onSuccess: (data, variables) => {
      // Invalidate and prefetch the new session
      queryClient.setQueryData(sentencePracticeKeys.session(data.sessionId), {
        session: {
          id: data.sessionId,
          originalText: data.originalText,
          normalizedText: data.originalText,
          language: variables.language,
          scriptVariant: variables.scriptVariant,
          status: 'READY',
          createdAt: new Date().toISOString(),
          updatedAt: new Date().toISOString(),
        },
        characters: data.characters.map((char) => ({
          id: `${data.sessionId}-${char.position}`,
          sessionId: data.sessionId,
          position: char.position,
          character: char.character,
          characterId: char.characterId,
          tokenIndex: char.position,
          practiceStatus: char.status,
          strokeDataStatus: char.strokeDataAvailable ? 'AVAILABLE' : 'MISSING',
          strokeCount: char.strokeCount,
        })),
        attempts: [],
        progress: {
          completed: 0,
          total: data.totalCharacters,
          practiceable: data.practiceableCharacters,
          percent: 0,
        },
      });
    },
  });

  const analyze = useCallback(
    (request: AnalyzeSentenceRequest) => {
      return mutation.mutateAsync(request);
    },
    [mutation],
  );

  return {
    analyze,
    isLoading: mutation.isPending,
    isError: mutation.isError,
    error: mutation.error,
    sessionId: mutation.data?.sessionId,
    reset: mutation.reset,
  };
}

/**
 * Query hook for fetching a specific sentence practice session.
 */
export function useSentenceSession(sessionId: string | null) {
  const query = useQuery({
    queryKey: sentencePracticeKeys.session(sessionId ?? ''),
    queryFn: () => getSentenceSession(sessionId!),
    enabled: Boolean(sessionId),
    staleTime: 1000 * 60 * 2, // 2 minutes
    gcTime: 1000 * 60 * 30, // 30 minutes
    retry: 1,
  });

  return {
    ...query,
    session: query.data?.session,
    characters: query.data?.characters ?? [],
    attempts: query.data?.attempts ?? [],
    progress: query.data?.progress,
  };
}

/**
 * Detect language hint from text content.
 * Returns a suggestion based on character patterns.
 */
export function detectLanguageHint(text: string): 'ja' | 'zh' | null {
  if (!text.trim()) return null;

  // Check for Japanese-specific characters (hiragana/katakana)
  const hasKana = /[぀-ゟ゠-ヿ]/.test(text);
  if (hasKana) return 'ja';

  // Check for Chinese-specific patterns (no kana, has CJK)
  const hasCJK = /[一-鿿]/.test(text);
  if (hasCJK && !hasKana) return 'zh';

  return null;
}
