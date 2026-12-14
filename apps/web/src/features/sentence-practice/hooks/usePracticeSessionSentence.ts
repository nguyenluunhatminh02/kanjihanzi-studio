'use client';

/**
 * Sentence practice session hook for the guided writing workspace.
 *
 * Loads the session via GET /sentence-practice/sessions/:sessionId, resolves
 * the character at the route position, tracks local workspace state (mode,
 * guide, strokes, evaluation phase) and runs the full submit pipeline:
 * evaluate -> save attempt -> complete character (PASSED only).
 *
 * Distinct from features/writing's usePracticeSession (per-character lesson
 * practice) — name kept unique on purpose, but the evaluation/save helpers
 * are shared rather than forked.
 */

import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import type {
  CharacterStrokeData,
  SentencePracticeCharacterDto,
  SentencePracticeSessionResponse,
  UserStroke,
} from '@kanjihanzi/shared';
import { evaluateAttempt } from '@/canvas/evaluators';
import type { AttemptEvaluation } from '@/canvas/evaluators';
import { useSession } from '@/features/auth/useSession';
import type { SaveStatus, WorkspaceMode, WorkspacePhase } from '@/features/writing';
import {
  buildAttemptPayload,
  generateIdempotencyKey,
  saveGuestAttempt,
  submitPracticeAttempt,
  usePracticeStrokeData,
} from '@/features/writing';
import { completeCharacter, getSentenceSession } from '../services/practice-session.service';
import {
  canSubmitTrace,
  initialTraceState,
  onTraceClear,
  onTracePenUp,
  onTraceUndo,
  strokesForTraceSubmit,
  type TraceModeState,
} from '../traceMode';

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
  /** True when the attempt can be submitted (strokes + geometry + drawing phase). */
  canSubmit: boolean;
  /** Workspace lifecycle: drawing surface vs evaluation result view. */
  phase: WorkspacePhase;
  /** Evaluation result of the current attempt (null until first submit). */
  evaluation: AttemptEvaluation | null;
  /** Save status of the current attempt (server or guest store). */
  saveStatus: SaveStatus;
  /** Error while saving the attempt to the ledger / guest store. */
  saveError: string | null;
  /** True while the submit pipeline (evaluate + save + complete) runs. */
  isCompleting: boolean;
  /** Error from the complete-character API call. */
  completeError: string | null;
  /**
   * Evaluate + save the attempt, then complete the character only when the
   * evaluation PASSED. Resolves true only after a successful completion
   * (the caller may auto-advance on true).
   */
  submit: () => Promise<boolean>;
  /** Reset local drawing + evaluation state (retry). */
  resetAttempt: () => void;
  /** Auto-advance preference (persisted in component state). */
  autoAdvance: boolean;
  setAutoAdvance: (value: boolean) => void;
  /** Progress x/y from the server (completed/practiceable/unsupported). */
  progress: {
    completed: number;
    total: number;
    practiceable: number;
    unsupported: number;
    percent: number;
  } | null;
  /** Next practiceable position after the current one, null when none. */
  nextPosition: number | null;
  /** Previous practiceable position before the current one, null when none. */
  prevPosition: number | null;
  /** True when every practiceable character is completed. */
  isSentenceComplete: boolean;
  /** Trace mode state (expected stroke index, passed strokes, feedback). */
  traceState: TraceModeState;
  /** Session language (ja | zh) for lang attributes — never inferred from glyphs. */
  language: 'ja' | 'zh' | null;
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
  const { isAuthenticated } = useSession();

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
      character.strokeDataStatus !== 'AVAILABLE' ||
      characterId === null);

  const strokeDataQuery = usePracticeStrokeData(characterId ?? '');
  const strokeData = characterId ? (strokeDataQuery.data ?? null) : null;

  // Workspace mode — local state + URL (no zustand store; avoids conflicts
  // with any concurrently-created sentence-practice store).
  const [mode, setModeState] = useState<WorkspaceMode>('TRACE');
  const [showGuide, setShowGuide] = useState(true);
  const [strokes, setStrokes] = useState<UserStroke[]>([]);
  const [phase, setPhase] = useState<WorkspacePhase>('drawing');
  const [evaluation, setEvaluation] = useState<AttemptEvaluation | null>(null);
  const [saveStatus, setSaveStatus] = useState<SaveStatus>('idle');
  const [saveError, setSaveError] = useState<string | null>(null);
  const [isCompleting, setIsCompleting] = useState(false);
  const [completeError, setCompleteError] = useState<string | null>(null);
  const [autoAdvance, setAutoAdvanceState] = useState(true);
  const [traceState, setTraceState] = useState<TraceModeState>(initialTraceState());

  /** Epoch ms when the current drawing attempt started (for durationMs). */
  const attemptStartedAtRef = useRef<number>(Date.now());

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

  // Reset drawing/evaluation state whenever the practiceable character changes.
  useEffect(() => {
    setStrokes([]);
    setPhase('drawing');
    setEvaluation(null);
    setSaveStatus('idle');
    setSaveError(null);
    setCompleteError(null);
    setIsCompleting(false);
    setTraceState(initialTraceState());
    attemptStartedAtRef.current = Date.now();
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

  const onStrokesChange = useCallback(
    (next: UserStroke[]) => {
      const prevLength = strokes.length;

      setStrokes(next);
      // Redrawing invalidates a previous evaluation overlay.
      setEvaluation((prev) => (prev ? null : prev));
      if (next.length === 0) {
        attemptStartedAtRef.current = Date.now();
        if (mode === 'TRACE') {
          setTraceState(onTraceClear());
        }
        return;
      }

      if (mode !== 'TRACE') return;

      if (next.length > prevLength) {
        // New stroke committed — evaluate against the expected reference.
        const latest = next[next.length - 1];
        if (latest) {
          setTraceState((prev) => onTracePenUp(prev, latest, strokeData).state);
        }
      } else if (next.length < prevLength && prevLength > 0) {
        // Undo removed the last committed stroke — un-pass it if needed.
        const removed = strokes[prevLength - 1];
        if (removed) {
          setTraceState((prev) => onTraceUndo(prev, removed.id));
        }
      }
    },
    [mode, strokes, strokeData],
  );

  const strokeCountLabel = useMemo(
    () => ({
      // Trace mode counts passed strokes (expected index); freehand counts committed strokes.
      current: mode === 'TRACE' ? traceState.expectedStrokeIndex : strokes.length,
      total: strokeData?.strokeCount ?? strokeData?.strokes.length ?? 0,
    }),
    [mode, traceState.expectedStrokeIndex, strokes.length, strokeData],
  );

  const canSubmit =
    mode === 'TRACE'
      ? canSubmitTrace(traceState, strokeData) && !isCompleting && phase === 'drawing'
      : strokes.length > 0 && strokeData !== null && !isCompleting && phase === 'drawing';

  /**
   * Complete the character on the server and patch the cached session.
   * Only called after a PASSED evaluation + successful attempt save.
   */
  const completeAfterPass = useCallback(
    async (writingAttemptId?: string): Promise<boolean> => {
      if (!session || !character || isCompleting) return false;
      if (isUnsupported) return false;

      setIsCompleting(true);
      setCompleteError(null);
      try {
        // Authed: link the server ledger row. Guest: explicit PASSED claim
        // (evaluation is browser-side for guests; backend rejects empty body).
        const result = await completeCharacter(
          sessionId,
          character.position,
          writingAttemptId ? { writingAttemptId } : { clientResult: 'PASSED' as const },
        );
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
    },
    [session, character, isCompleting, isUnsupported, sessionId, queryClient],
  );

  /**
   * Full submit pipeline (mirrors features/writing usePracticeSession.submit):
   *   1. evaluateAttempt(strokes, strokeData)
   *   2. INCOMPLETE -> show feedback, never save/complete
   *   3. save the attempt (authed: POST /practice/attempts; guest: IndexedDB)
   *   4. PASSED -> completeCharacter with the saved attempt id (when any)
   *   5. FAILED/NEEDS_IMPROVEMENT -> show feedback, no completion, retry allowed
   * Resolves true only when the character was actually completed.
   */
  const submit = useCallback(async (): Promise<boolean> => {
    if (!session || !character || isCompleting || phase !== 'drawing') return false;
    if (isUnsupported || !characterId || !strokeData || strokes.length === 0) return false;

    setIsCompleting(true);
    setSaveError(null);
    setCompleteError(null);
    setSaveStatus('saving');

    try {
      // Step 1: client-side evaluation.
      // Trace mode submits only the passed strokes; freehand submits all.
      const strokesToEvaluate = mode === 'TRACE' ? strokesForTraceSubmit(strokes, traceState) : strokes;
      const result = evaluateAttempt(strokesToEvaluate, strokeData);
      setEvaluation(result);
      setPhase('result');

      // Step 2: incomplete attempts are not saved and never complete.
      if (result.result === 'INCOMPLETE') {
        setSaveStatus('idle');
        return false;
      }

      // Step 3: persist the attempt (server ledger or guest store).
      const durationMs = Date.now() - attemptStartedAtRef.current;
      let writingAttemptId: string | undefined;

      if (isAuthenticated) {
        const payload = buildAttemptPayload({
          characterId,
          mode,
          strokeData,
          evaluation: result,
          durationMs,
          idempotencyKey: generateIdempotencyKey(),
          userStrokes: strokes,
        });
        const response = await submitPracticeAttempt(payload);
        writingAttemptId = response?.id || undefined;
        setSaveStatus('saved');
      } else {
        await saveGuestAttempt({
          characterId,
          overallScore: result.overallScore,
          result: result.result,
        });
        setSaveStatus('saved-local');
      }

      // Step 4: completion gate — only PASSED completes the character.
      // FAILED keeps the learner on the result view for a retry.
      if (result.result !== 'PASSED') {
        return false;
      }

      return await completeAfterPass(writingAttemptId);
    } catch (error) {
      const message = error instanceof Error ? error.message : 'Failed to save attempt';
      setSaveStatus('error');
      setSaveError(message);
      // Keep the result view visible so the learner still gets feedback.
      return false;
    } finally {
      setIsCompleting(false);
    }
  }, [
    session,
    character,
    isCompleting,
    phase,
    isUnsupported,
    characterId,
    strokeData,
    strokes,
    isAuthenticated,
    mode,
    traceState,
    completeAfterPass,
  ]);

  const resetAttempt = useCallback(() => {
    setStrokes([]);
    setPhase('drawing');
    setEvaluation(null);
    setSaveStatus('idle');
    setSaveError(null);
    setCompleteError(null);
    setTraceState(initialTraceState());
    attemptStartedAtRef.current = Date.now();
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
        practiceable: session.progress.practiceable,
        unsupported: Math.max(0, session.progress.total - session.progress.practiceable),
        percent: session.progress.percent,
      }
    : null;

  /**
   * Practiceable rows in position order: not UNSUPPORTED and stroke data is
   * AVAILABLE. Punctuation/gaps in positions are skipped, so next/prev are
   * derived from this list rather than arithmetic on the raw position.
   */
  const practiceableCharacters = useMemo(() => {
    if (!session) return [];
    return session.characters
      .filter((c) => c.practiceStatus !== 'UNSUPPORTED' && c.strokeDataStatus === 'AVAILABLE')
      .sort((a, b) => a.position - b.position);
  }, [session]);

  const nextPosition = useMemo(() => {
    const idx = practiceableCharacters.findIndex((c) => c.position === position);
    if (idx < 0 || idx + 1 >= practiceableCharacters.length) return null;
    return practiceableCharacters[idx + 1].position;
  }, [practiceableCharacters, position]);

  const prevPosition = useMemo(() => {
    const idx = practiceableCharacters.findIndex((c) => c.position === position);
    if (idx <= 0) return null;
    return practiceableCharacters[idx - 1].position;
  }, [practiceableCharacters, position]);

  const isSentenceComplete = useMemo(() => {
    return (
      practiceableCharacters.length > 0 &&
      practiceableCharacters.every((c) => c.practiceStatus === 'COMPLETED')
    );
  }, [practiceableCharacters]);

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
    phase,
    evaluation,
    saveStatus,
    saveError,
    isCompleting,
    completeError,
    submit,
    resetAttempt,
    autoAdvance,
    setAutoAdvance,
    progress,
    nextPosition,
    prevPosition,
    isSentenceComplete,
    traceState,
    language: session?.session.language ?? null,
  };
}
