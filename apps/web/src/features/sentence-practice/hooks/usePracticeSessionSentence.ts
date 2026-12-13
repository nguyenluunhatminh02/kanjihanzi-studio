'use client';

/**
 * Sentence practice session hook for the guided writing workspace.
 *
 * Loads the session via GET /sentence-practice/sessions/:sessionId, resolves
 * the character at the route position, tracks local workspace state (mode,
 * guide, strokes, completion) and wires character completion through
 * POST .../characters/:position/complete.
 *
 * Distinct from features/writing's usePracticeSession (per-character lesson
 * practice) — name kept unique on purpose.
 */

import { useCallback, useEffect, useMemo, useState } from 'react';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import type {
  CharacterStrokeData,
  SentencePracticeCharacterDto,
  SentencePracticeSessionResponse,
  UserStroke,
} from '@kanjihanzi/shared';
import type { WorkspaceMode } from '@/features/writing';
import { usePracticeStrokeData } from '@/features/writing/api';
import { completeCharacter, getSentenceSession } from '../services/practice-session.service';

/** Query keys for sentence-practice session caches. */
export const sentencePracticeKeys = {
  all: ['sentence-practice'] as const,
  session: (sessionId: string) => [...sentencePracticeKeys.all, 'session', sessionId] as const,
};

export interface UsePracticeSessionSentenceOptions {
  sessionId: string;
  /** Zero-based character position from the route. */
  position: number;
}

export interface UsePracticeSessionSentenceResult {
  /** Full session payload (session + characters + attempts + progress). */
  session: SentencePracticeSessionResponse | undefined;
  isLoading: boolean;
  isError: boolean;
  error: string | null;
  /** Character row at the route position (null when missing). */
  character: SentencePracticeCharacterDto | null;
  /** Resolved practiceable characterId, null for unsupported rows. */
  characterId: string | null;
  /** True when the row has no stroke data / no character record. */
  isUnsupported: boolean;
  /** Stroke geometry for the current character (null until loaded / unsupported). */
  strokeData: CharacterStrokeData | null;
  strokeDataQuery: ReturnType<typeof usePracticeStrokeData>;
  /** Current canvas mode. */
  mode: WorkspaceMode;
  setMode: (mode: WorkspaceMode) => void;
  showGuide: boolean;
  toggleGuide: () => void;
  showHint: () => void;
  replayAnimation: () => void;
  /** Completed user strokes. */
  strokes: UserStroke[];
  onStrokesChange: (strokes: UserStroke[]) => void;
  strokeCountLabel: { current: number; total: number };
  /** True when the character can be submitted (strokes present + geometry). */
  canSubmit: boolean;
  /** Submit: evaluate is NOT forked here — callers run evaluateAttempt. */
  isCompleting: boolean;
  completeError: string | null;
  /** Mark the current character COMPLETED via the API. */
  markComplete: () => Promise<boolean>;
  /** Reset local drawing state (retry). */
  resetAttempt: () => void;
  /** Auto-advance preference (persisted in component state). */
  autoAdvance: boolean;
  setAutoAdvance: (value: boolean) => void;
  /** Progress x/y from the server. */
  progress: { completed: number; total: number; percent: number } | null;
  /** Next practiceable position after the current one, null when none. */
  nextPosition: number | null;
  /** True when every practiceable character is completed. */
  isSentenceComplete: boolean;
}

/**
 * Dispatch an imperative canvas command on the [data-canvas-root] wrapper.
 * Used for undo/clear/replay when composing minimal controls.
 */
export function dispatchCanvasCommand(
  command: 'play' | 'pause' | 'replay' | 'undo' | 'clear',
): void {
  const root = document.querySelector<HTMLElement>('[data-canvas-root]');
  root?.dispatchEvent(new CustomEvent(`canvas:${command}`));
}

export function usePracticeSessionSentence(
  options: UsePracticeSessionSentenceOptions,
): UsePracticeSessionSentenceResult {
  const { sessionId, position } = options;
  const queryClient = useQueryClient();

  const sessionQuery = useQuery({
    queryKey: sentencePracticeKeys.session(sessionId),
    queryFn: async (): Promise<SentencePracticeSessionResponse> => getSentenceSession(sessionId),
    enabled: Boolean(sessionId),
    staleTime: 30_000,
    retry: 1,
  });

  const session = sessionQuery.data;

  const character = useMemo(() => {
    if (!session) return null;
    return session.characters.find((c) => c.position === position) ?? null;
  }, [session, position]);

  const characterId =
    character && character.strokeDataStatus === 'AVAILABLE' && character.characterId
      ? character.characterId
      : null;

  const isUnsupported =
    character !== null &&
    (character.practiceStatus === 'UNSUPPORTED' ||
      character.strokeDataStatus === 'MISSING' ||
      characterId === null);

  const strokeDataQuery = usePracticeStrokeData(characterId ?? '');
  const strokeData = characterId ? (strokeDataQuery.data ?? null) : null;

  // Workspace mode — local state + URL (no zustand store; avoids conflicts
  // with any concurrently-created sentence-practice store).
  const [mode, setModeState] = useState<WorkspaceMode>('TRACE');
  const [showGuide, setShowGuide] = useState(true);
  const [strokes, setStrokes] = useState<UserStroke[]>([]);
  const [isCompleting, setIsCompleting] = useState(false);
  const [completeError, setCompleteError] = useState<string | null>(null);
  const [autoAdvance, setAutoAdvanceState] = useState(true);

  // Restore mode/autoAdvance from the URL query on mount.
  useEffect(() => {
    if (typeof window === 'undefined') return;
    const params = new URLSearchParams(window.location.search);
    const modeParam = params.get('mode');
    if (modeParam === 'animation') setModeState('ANIMATION');
    else if (modeParam === 'trace') setModeState('TRACE');
    else if (modeParam === 'freehand') setModeState('FREEHAND');
    const auto = params.get('auto');
    if (auto === '0') setAutoAdvanceState(false);
    else if (auto === '1') setAutoAdvanceState(true);
  }, []);

  // Reset drawing state whenever the practiceable character changes.
  useEffect(() => {
    setStrokes([]);
    setCompleteError(null);
    setIsCompleting(false);
  }, [characterId, position]);

  const setMode = useCallback((next: WorkspaceMode) => {
    setModeState(next);
    if (next === 'TRACE') setShowGuide(true);
    else setShowGuide(false);
    // Reflect mode in the URL without a navigation.
    if (typeof window !== 'undefined') {
      const url = new URL(window.location.href);
      url.searchParams.set('mode', next.toLowerCase());
      window.history.replaceState(null, '', url.toString());
    }
  }, []);

  const toggleGuide = useCallback(() => setShowGuide((v) => !v), []);
  const showHint = useCallback(() => setShowGuide(true), []);

  const replayAnimation = useCallback(() => {
    dispatchCanvasCommand('replay');
  }, []);

  const onStrokesChange = useCallback((next: UserStroke[]) => {
    setStrokes(next);
  }, []);

  const strokeCountLabel = useMemo(
    () => ({
      current: strokes.length,
      total: strokeData?.strokeCount ?? strokeData?.strokes.length ?? 0,
    }),
    [strokes.length, strokeData],
  );

  const canSubmit = strokes.length > 0 && strokeData !== null && !isCompleting;

  const markComplete = useCallback(async (): Promise<boolean> => {
    if (!session || !character || isCompleting) return false;
    if (isUnsupported) return false;

    setIsCompleting(true);
    setCompleteError(null);
    try {
      const result = await completeCharacter(sessionId, character.position, {});
      // Patch the cached session with the server response so the character
      // sequence and progress update without a refetch.
      queryClient.setQueryData<SentencePracticeSessionResponse>(
        sentencePracticeKeys.session(sessionId),
        (prev) =>
          prev
            ? {
                session: result.session,
                characters: prev.characters.map((c) =>
                  c.position === character.position
                    ? { ...c, practiceStatus: 'COMPLETED' as const }
                    : c,
                ),
                attempts: prev.attempts,
                progress: result.progress,
              }
            : prev,
      );
      return true;
    } catch (error) {
      const message = error instanceof Error ? error.message : 'Failed to mark character complete';
      setCompleteError(message);
      return false;
    } finally {
      setIsCompleting(false);
    }
  }, [session, character, isCompleting, isUnsupported, sessionId, queryClient]);

  const resetAttempt = useCallback(() => {
    setStrokes([]);
    setCompleteError(null);
    dispatchCanvasCommand('clear');
  }, []);

  const setAutoAdvance = useCallback((value: boolean) => {
    setAutoAdvanceState(value);
    if (typeof window !== 'undefined') {
      const url = new URL(window.location.href);
      if (value) url.searchParams.delete('auto');
      else url.searchParams.set('auto', '0');
      window.history.replaceState(null, '', url.toString());
    }
  }, []);

  const progress = session
    ? {
        completed: session.progress.completed,
        total: session.progress.total,
        percent: session.progress.percent,
      }
    : null;

  const nextPosition = useMemo(() => {
    if (!session) return null;
    const practiceable = session.characters
      .filter((c) => c.practiceStatus !== 'UNSUPPORTED')
      .sort((a, b) => a.position - b.position);
    const idx = practiceable.findIndex((c) => c.position === position);
    if (idx < 0 || idx + 1 >= practiceable.length) return null;
    return practiceable[idx + 1].position;
  }, [session, position]);

  const isSentenceComplete = useMemo(() => {
    if (!session) return false;
    const practiceable = session.characters.filter((c) => c.practiceStatus !== 'UNSUPPORTED');
    return practiceable.length > 0 && practiceable.every((c) => c.practiceStatus === 'COMPLETED');
  }, [session]);

  const errorMessage = sessionQuery.isError
    ? sessionQuery.error instanceof Error
      ? sessionQuery.error.message
      : 'Could not load the practice session.'
    : null;

  return {
    session,
    isLoading: sessionQuery.isLoading,
    isError: sessionQuery.isError,
    error: errorMessage,
    character,
    characterId,
    isUnsupported,
    strokeData,
    strokeDataQuery,
    mode,
    setMode,
    showGuide,
    toggleGuide,
    showHint,
    replayAnimation,
    strokes,
    onStrokesChange,
    strokeCountLabel,
    canSubmit,
    isCompleting,
    completeError,
    markComplete,
    resetAttempt,
    autoAdvance,
    setAutoAdvance,
    progress,
    nextPosition,
    isSentenceComplete,
  };
}
