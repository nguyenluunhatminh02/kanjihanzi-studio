'use client';

/**
 * Practice session state machine for /practice/[characterId] (PRD 9.3,
 * 10.5-10.6, 17.12).
 *
 * - Owns mode (Trace/Freehand), guide visibility, completed strokes and the
 *   current evaluation result as session state (PRD 15.4).
 * - Runs the browser-side evaluation pipeline on Submit (PRD 17.12).
 * - Saves signed-in attempts via POST /practice/attempts with an
 *   Idempotency-Key; guests persist to IndexedDB (PRD 20.6, 23.1).
 * - Emits PRD 4.4 analytics events without blocking the flow.
 */

import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import type {
  AttemptStrokeResult,
  CharacterStrokeData,
  CreateAttemptRequest,
  PracticeResult,
  UserStroke,
} from '@kanjihanzi/shared';
import { evaluateAttempt } from '@/canvas/evaluators';
import type { AttemptEvaluation } from '@/canvas/evaluators';
import { useSession } from '@/features/auth/useSession';
import { generateIdempotencyKey, submitPracticeAttempt } from './api';
import { saveGuestAttempt } from './guestAttempts';
import {
  trackAttemptFailed,
  trackAttemptPassed,
  trackAttemptSubmitted,
  trackCharacterOpened,
  trackFreehandStarted,
  trackHintRequested,
  trackStrokeAnimationPlayed,
  trackTraceStarted,
} from './analytics';

/** Practice modes exposed by the workspace toggle (PRD 10.5, 16.7). */
export type WorkspaceMode = 'TRACE' | 'FREEHAND' | 'ANIMATION';

/** Lifecycle of the workspace view. */
export type WorkspacePhase = 'drawing' | 'result';

/** Save status for the current attempt. */
export type SaveStatus = 'idle' | 'saving' | 'saved' | 'saved-local' | 'error';

export interface PracticeSessionState {
  mode: WorkspaceMode;
  showGuide: boolean;
  phase: WorkspacePhase;
  strokes: UserStroke[];
  evaluation: AttemptEvaluation | null;
  saveStatus: SaveStatus;
  saveError: string | null;
  /** True while the Submit pipeline (evaluate + save) is running. */
  isSubmitting: boolean;
}

export interface UsePracticeSessionOptions {
  characterId: string;
  lessonId?: string;
  strokeData: CharacterStrokeData | null;
  /** Initial workspace mode (e.g. ANIMATION from ?mode=animation). */
  initialMode?: WorkspaceMode;
}

export interface UsePracticeSessionResult extends PracticeSessionState {
  /** Current stroke count / expected total (PRD 10.5 "Stroke: 2 / 4"). */
  strokeCountLabel: { current: number; total: number };
  canSubmit: boolean;
  setMode: (mode: WorkspaceMode) => void;
  toggleGuide: () => void;
  onStrokesChange: (strokes: UserStroke[]) => void;
  showHint: () => void;
  replayAnimation: () => void;
  /** Evaluate + save; no-op while already submitting or without strokes. */
  submit: () => Promise<void>;
  /** Return from the result view and clear strokes for another try. */
  retry: () => void;
}

function buildStrokeResults(evaluation: AttemptEvaluation): AttemptStrokeResult[] {
  return evaluation.strokes.map((stroke) => ({
    strokeIndex: stroke.strokeIndex,
    score: stroke.score,
    passed: stroke.passed,
    errors: [...stroke.errors],
    metrics: { ...stroke.metrics },
  }));
}

export interface BuildAttemptPayloadInput {
  characterId: string;
  lessonId?: string;
  mode: WorkspaceMode;
  strokeData: CharacterStrokeData;
  evaluation: AttemptEvaluation;
  durationMs: number;
  idempotencyKey: string;
  /** Raw pointer trajectories for optional server-side re-evaluation (F-01). */
  userStrokes?: UserStroke[];
}

/** Build the POST /practice/attempts body from an evaluation (shared with sentence practice). */
export function buildAttemptPayload(input: BuildAttemptPayloadInput): CreateAttemptRequest {
  // API PracticeMode does not include ANIMATION; map animation submissions to TRACE.
  const apiMode = input.mode === 'ANIMATION' ? 'TRACE' : input.mode;
  return {
    idempotencyKey: input.idempotencyKey,
    characterId: input.characterId,
    lessonId: input.lessonId,
    mode: apiMode,
    datasetVersion: input.strokeData.datasetVersion,
    algorithmVersion: input.evaluation.algorithmVersion,
    totalStrokes: input.evaluation.totalStrokes,
    passedStrokes: input.evaluation.passedStrokes,
    mistakeCount: input.evaluation.mistakeCount,
    overallScore: input.evaluation.overallScore,
    durationMs: Math.max(0, Math.round(input.durationMs)),
    result: input.evaluation.result,
    strokeResults: buildStrokeResults(input.evaluation),
    // F-01: include raw trajectories when available for server-side verification.
    ...(input.userStrokes ? { userStrokes: input.userStrokes } : {}),
  };
}

export function usePracticeSession(options: UsePracticeSessionOptions): UsePracticeSessionResult {
  const { characterId, lessonId, strokeData, initialMode = 'TRACE' } = options;

  const { isAuthenticated, isLoading: isSessionLoading } = useSession();

  const [mode, setModeState] = useState<WorkspaceMode>(initialMode);
  const [showGuide, setShowGuide] = useState(initialMode !== 'ANIMATION');
  const [phase, setPhase] = useState<WorkspacePhase>('drawing');
  const [strokes, setStrokes] = useState<UserStroke[]>([]);
  const [evaluation, setEvaluation] = useState<AttemptEvaluation | null>(null);
  const [saveStatus, setSaveStatus] = useState<SaveStatus>('idle');
  const [saveError, setSaveError] = useState<string | null>(null);
  const [isSubmitting, setIsSubmitting] = useState(false);

  /** Epoch ms when the current drawing attempt started (for durationMs). */
  const attemptStartedAtRef = useRef<number>(Date.now());

  // Reset the session when the learner navigates to another character.
  useEffect(() => {
    setModeState(initialMode);
    setShowGuide(initialMode !== 'ANIMATION');
    setPhase('drawing');
    setStrokes([]);
    setEvaluation(null);
    setSaveStatus('idle');
    setSaveError(null);
    setIsSubmitting(false);
    attemptStartedAtRef.current = Date.now();
  }, [characterId, initialMode]);

  // Analytics: character_opened once per character load (PRD 4.4).
  useEffect(() => {
    if (!characterId) return;
    trackCharacterOpened({ characterId });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [characterId]);

  const setMode = useCallback((next: WorkspaceMode) => {
    setModeState((current) => {
      if (current === next) return current;
      if (next === 'TRACE') {
        trackTraceStarted();
        setShowGuide(true);
      } else if (next === 'FREEHAND') {
        trackFreehandStarted();
        // Freehand hides the reference by default (PRD 16.7 Mode C).
        setShowGuide(false);
      } else {
        // ANIMATION: autoplay reference; no guide overlay.
        setShowGuide(false);
      }
      return next;
    });
  }, []);

  const toggleGuide = useCallback(() => {
    setShowGuide((visible) => {
      if (!visible) {
        trackHintRequested({ mode });
      }
      return !visible;
    });
  }, [mode]);

  const showHint = useCallback(() => {
    setShowGuide((visible) => {
      if (!visible) {
        trackHintRequested({ mode });
      }
      return true;
    });
  }, [mode]);

  const replayAnimation = useCallback(() => {
    trackStrokeAnimationPlayed({ characterId });
    const root = document.querySelector<HTMLElement>('[data-canvas-root]');
    root?.dispatchEvent(new CustomEvent('canvas:replay'));
  }, [characterId]);

  const onStrokesChange = useCallback((next: UserStroke[]) => {
    setStrokes(next);
    // Redrawing invalidates a previous result view overlay.
    setEvaluation((prev) => (prev ? null : prev));
    if (next.length === 0) {
      attemptStartedAtRef.current = Date.now();
    }
  }, []);

  const strokeCountLabel = useMemo(
    () => ({
      current: strokes.length,
      total: strokeData?.strokeCount ?? strokeData?.strokes.length ?? 0,
    }),
    [strokes.length, strokeData],
  );

  const canSubmit =
    !isSubmitting && phase === 'drawing' && strokes.length > 0 && strokeData !== null;

  const submit = useCallback(async () => {
    if (!strokeData || strokes.length === 0 || isSubmitting) return;

    setIsSubmitting(true);
    setSaveError(null);
    setSaveStatus('saving');

    try {
      // Step: client-side evaluation (PRD 17.12).
      const result = evaluateAttempt(strokes, strokeData);
      setEvaluation(result);
      setPhase('result');

      const durationMs = Date.now() - attemptStartedAtRef.current;
      const analyticsProps = {
        characterId,
        mode,
        overallScore: result.overallScore,
        result: result.result,
      };

      trackAttemptSubmitted(analyticsProps);
      if (result.result === 'PASSED') {
        trackAttemptPassed(analyticsProps);
      } else {
        trackAttemptFailed(analyticsProps);
      }

      // Skip saving incomplete attempts with nothing meaningful to record.
      if (result.result === 'INCOMPLETE') {
        setSaveStatus('idle');
        return;
      }

      if (isSessionLoading) {
        // Session still resolving; fall through to guest path only after load.
        // Caller can retry save; for now mark as local so the UI is honest.
      }

      if (isAuthenticated) {
        const payload = buildAttemptPayload({
          characterId,
          lessonId,
          mode,
          strokeData,
          evaluation: result,
          durationMs,
          idempotencyKey: generateIdempotencyKey(),
          userStrokes: strokes,
        });

        await submitPracticeAttempt(payload);
        setSaveStatus('saved');
      } else {
        await saveGuestAttempt({
          characterId,
          lessonId,
          overallScore: result.overallScore,
          result: result.result,
        });
        setSaveStatus('saved-local');
      }
    } catch (error) {
      const message = error instanceof Error ? error.message : 'Failed to save attempt';
      setSaveStatus('error');
      setSaveError(message);
      // Keep the result view visible so the learner still gets feedback;
      // the error banner offers a retry path via Retry -> Submit again.
    } finally {
      setIsSubmitting(false);
    }
  }, [
    strokeData,
    strokes,
    isSubmitting,
    characterId,
    lessonId,
    mode,
    isAuthenticated,
    isSessionLoading,
  ]);

  const retry = useCallback(() => {
    setPhase('drawing');
    setEvaluation(null);
    setSaveStatus('idle');
    setSaveError(null);
    setStrokes([]);
    attemptStartedAtRef.current = Date.now();
    // Clear the canvas through the engine's imperative event bus.
    const root = document.querySelector<HTMLElement>('[data-canvas-root]');
    root?.dispatchEvent(new CustomEvent('canvas:clear'));
  }, []);

  return {
    mode,
    showGuide,
    phase,
    strokes,
    evaluation,
    saveStatus,
    saveError,
    isSubmitting,
    strokeCountLabel,
    canSubmit,
    setMode,
    toggleGuide,
    onStrokesChange,
    showHint,
    replayAnimation,
    submit,
    retry,
  };
}
