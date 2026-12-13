'use client';

/**
 * React hook for managing guest sentence practice sessions.
 * Provides session loading, saving, and clearing with automatic expiration handling.
 */

import * as React from 'react';
import {
  clearAllGuestSentenceSessions,
  clearGuestSentenceSession,
  getGuestSentenceSession,
  saveGuestSentenceSession,
  updateSessionPositions,
} from './guest-session-storage';
import type { GuestSentencePositionStatus, GuestSentenceSession } from './guest-session-storage';

/**
 * Hook to load and manage a guest sentence practice session.
 */
export function useGuestSentenceSession(sessionId: string | null) {
  const [session, setSession] = React.useState<GuestSentenceSession | null>(null);
  const [isLoading, setIsLoading] = React.useState(false);
  const [error, setError] = React.useState<Error | null>(null);

  const loadSession = React.useCallback(async () => {
    if (!sessionId) {
      setSession(null);
      return;
    }

    setIsLoading(true);
    setError(null);
    try {
      const loaded = await getGuestSentenceSession(sessionId);
      setSession(loaded ?? null);
    } catch (err) {
      const error = err instanceof Error ? err : new Error(String(err));
      setError(error);
      setSession(null);
    } finally {
      setIsLoading(false);
    }
  }, [sessionId]);

  React.useEffect(() => {
    loadSession();
  }, [loadSession]);

  const saveSession = React.useCallback(
    async (
      sessionData: Omit<GuestSentenceSession, 'updatedAt' | 'createdAt'> & {
        createdAt?: string;
      },
    ) => {
      setIsLoading(true);
      setError(null);
      try {
        const saved = await saveGuestSentenceSession(sessionData);
        setSession(saved);
        return saved;
      } catch (err) {
        const error = err instanceof Error ? err : new Error(String(err));
        setError(error);
        throw error;
      } finally {
        setIsLoading(false);
      }
    },
    [],
  );

  const updatePositions = React.useCallback(
    async (positions: GuestSentencePositionStatus[], lastPosition: number) => {
      if (!sessionId) {
        throw new Error('No session ID available');
      }

      setIsLoading(true);
      setError(null);
      try {
        const updated = await updateSessionPositions(sessionId, positions, lastPosition);
        if (updated) {
          setSession(updated);
        }
        return updated;
      } catch (err) {
        const error = err instanceof Error ? err : new Error(String(err));
        setError(error);
        throw error;
      } finally {
        setIsLoading(false);
      }
    },
    [sessionId],
  );

  const clearSession = React.useCallback(async () => {
    if (!sessionId) return;

    setIsLoading(true);
    setError(null);
    try {
      await clearGuestSentenceSession(sessionId);
      setSession(null);
    } catch (err) {
      const error = err instanceof Error ? err : new Error(String(err));
      setError(error);
    } finally {
      setIsLoading(false);
    }
  }, [sessionId]);

  const refresh = React.useCallback(async () => {
    await loadSession();
  }, [loadSession]);

  return {
    session,
    isLoading,
    error,
    saveSession,
    updatePositions,
    clearSession,
    refresh,
  };
}

/**
 * Hook to clear all guest sentence practice sessions.
 * Useful for cleanup during logout or data reset.
 */
export function useClearAllGuestSentenceSessions() {
  const [isClearing, setIsClearing] = React.useState(false);
  const [error, setError] = React.useState<Error | null>(null);

  const clearAll = React.useCallback(async () => {
    setIsClearing(true);
    setError(null);
    try {
      await clearAllGuestSentenceSessions();
    } catch (err) {
      const error = err instanceof Error ? err : new Error(String(err));
      setError(error);
      throw error;
    } finally {
      setIsClearing(false);
    }
  }, []);

  return { clearAll, isClearing, error };
}
