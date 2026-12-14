'use client';

/**
 * Writing Practice workspace (PRD sections 10.5, 10.6, 16, 17.12).
 *
 * Wires the canvas engine (WritingCanvas, dynamic import ssr:false) into
 * the PRD 10.5 layout: lesson/character header, meaning, square drawing
 * area, Trace/Freehand mode toggle, Show Hint / Replay / Undo / Clear with
 * keyboard shortcuts, stroke counter and Submit. On Submit the browser
 * evaluator runs (PRD 17.12) and the PRD 10.6 result view replaces the
 * drawing surface until Retry or Next Character.
 */

import dynamic from 'next/dynamic';
import Link from 'next/link';
import { useCallback, useMemo } from 'react';
import type { CharacterStrokeData } from '@kanjihanzi/shared';
import type { AttemptEvaluation } from '@/canvas/evaluators';
import { getStrokeErrorTip, primaryError } from '@/canvas/feedback';
import { StrokeProvenanceBadge } from '@/canvas/StrokeProvenanceBadge';
import type { FeedbackOverlay, UserStroke } from '@/canvas/types';
import { Skeleton } from '@/components/ui';
import { CharacterInfoPanel } from './CharacterInfoPanel';
import { PracticeControls } from './PracticeControls';
import { PracticeResultView } from './PracticeResultView';
import { usePracticeShortcuts } from './usePracticeShortcuts';
import type { WorkspaceMode } from './usePracticeSession';

// Canvas Engine is practice-only; keep it out of the shared bundle (PRD 26.1).
const WritingCanvas = dynamic(() => import('@/canvas/WritingCanvas'), {
  ssr: false,
  loading: () => (
    <div
      className="w-full aspect-square max-w-[500px] mx-auto rounded-lg bg-muted animate-pulse"
      aria-hidden="true"
    />
  ),
});

// Polished stroke-order animation (hanzi-writer) for mode === 'ANIMATION'.
// Loaded dynamically to keep hanzi-writer out of the shared bundle.
const HanziWriterAnimation = dynamic(
  () => import('@/canvas/HanziWriterAnimation').then((m) => m.HanziWriterAnimation),
  {
    ssr: false,
    loading: () => (
      <div
        className="w-full aspect-square max-w-[500px] mx-auto rounded-lg bg-muted animate-pulse"
        aria-hidden="true"
      />
    ),
  },
);

export interface PracticeWorkspaceProps {
  characterId: string;
  /** Optional lesson context from ?lessonId= (PRD 10.5 header). */
  lessonId: string | null;
  /** Lesson title, e.g. "Lesson 01". */
  lessonTitle: string | null;
  /** 1-based position within the lesson, e.g. { current: 1, total: 5 }. */
  characterPosition: { current: number; total: number } | null;
  glyph: string;
  meaning: string | null;
  /** Character readings for info panel (Onyomi/Kunyomi/Pinyin). */
  readings?: Array<{ type: string; value: string }>;
  /** Character language for info panel filtering. */
  language?: 'JAPANESE' | 'CHINESE';
  /** Script variant for info panel. */
  scriptVariant?: string;
  /** Learning level (only when known from lesson context). */
  level?: string | null;
  strokeData: CharacterStrokeData | null;
  /** True while stroke geometry or character metadata is loading. */
  isLoading: boolean;
  errorMessage: string | null;
  mode: WorkspaceMode;
  showGuide: boolean;
  phase: 'drawing' | 'result';
  strokes: UserStroke[];
  evaluation: AttemptEvaluation | null;
  saveStatus: 'idle' | 'saving' | 'saved' | 'saved-local' | 'error';
  saveError: string | null;
  isSubmitting: boolean;
  strokeCurrent: number;
  strokeTotal: number;
  canSubmit: boolean;
  onModeChange: (mode: WorkspaceMode) => void;
  onShowHint: () => void;
  onReplay: () => void;
  onUndo: () => void;
  onClear: () => void;
  onSubmit: () => void;
  onRetry: () => void;
  onStrokesChange: (strokes: UserStroke[]) => void;
  hasNextCharacter: boolean;
  nextCharacterHref: string | null;
  /** Highlight stroke index for trace mode guidance. */
  highlightStrokeIndex?: number | null;
}

function saveStatusNote(status: PracticeWorkspaceProps['saveStatus']): string | null {
  switch (status) {
    case 'saving':
      return 'Saving attempt…';
    case 'saved':
      return 'Attempt saved to your account.';
    case 'saved-local':
      return 'Attempt saved on this device. Sign in to sync your progress.';
    default:
      return null;
  }
}

export function PracticeWorkspace({
  characterId,
  lessonId,
  lessonTitle,
  characterPosition,
  glyph,
  meaning,
  readings,
  language,
  scriptVariant,
  level,
  strokeData,
  isLoading,
  errorMessage,
  mode,
  showGuide,
  phase,
  strokes,
  evaluation,
  saveStatus,
  saveError,
  isSubmitting,
  strokeCurrent,
  strokeTotal,
  canSubmit,
  onModeChange,
  onShowHint,
  onReplay,
  onUndo,
  onClear,
  onSubmit,
  onRetry,
  onStrokesChange,
  hasNextCharacter,
  nextCharacterHref,
  highlightStrokeIndex,
}: PracticeWorkspaceProps) {
  const drawingActive = phase === 'drawing';

  // Imperative canvas commands bubble from the [data-canvas-root] wrapper.
  const dispatchCanvas = useCallback((command: 'undo' | 'clear') => {
    const root = document.querySelector<HTMLElement>('[data-canvas-root]');
    root?.dispatchEvent(new CustomEvent(`canvas:${command}`));
  }, []);

  const handleUndo = useCallback(() => {
    dispatchCanvas('undo');
  }, [dispatchCanvas]);

  const handleClear = useCallback(() => {
    dispatchCanvas('clear');
  }, [dispatchCanvas]);

  usePracticeShortcuts({
    onShowHint,
    onReplay,
    onUndo: handleUndo,
    onClear: handleClear,
    onSubmit,
    onRetry,
    onModeTrace: () => onModeChange('TRACE'),
    onModeFreehand: () => onModeChange('FREEHAND'),
    drawingActive,
    canSubmit,
  });

  const feedbackOverlay = useMemo<FeedbackOverlay | null>(() => {
    if (!evaluation) return null;
    // On failure, surface a teachable one-sentence tip from the shared
    // errorCopy map (stroke number + glyph interpolated) on the canvas
    // overlay; otherwise show the overall attempt message.
    const firstFailed = evaluation.strokes.find((stroke) => !stroke.passed);
    const primary = firstFailed ? primaryError(firstFailed.errors) : undefined;
    const message =
      !evaluation.passed && firstFailed && primary
        ? getStrokeErrorTip(primary, {
            strokeNumber: firstFailed.strokeIndex + 1,
            glyph,
            expectedNextNumber:
              evaluation.order.expectedNextIndex !== undefined
                ? evaluation.order.expectedNextIndex + 1
                : undefined,
          })
        : evaluation.feedback;
    return {
      evaluations: evaluation.strokes,
      overallPassed: evaluation.passed,
      message,
    };
  }, [evaluation, glyph]);

  if (errorMessage) {
    return (
      <div
        role="alert"
        className="mx-auto max-w-2xl rounded-lg border border-destructive/30 bg-destructive/10 p-6 text-sm text-destructive"
      >
        <h2 className="mb-2 text-base font-semibold">Practice data unavailable</h2>
        <p>{errorMessage}</p>
        <p className="mt-2 text-muted-foreground">
          Try again in a moment, or pick another character.
        </p>
      </div>
    );
  }

  if (isLoading || !strokeData) {
    return (
      <div
        className="mx-auto w-full max-w-[500px] space-y-4"
        aria-busy="true"
        aria-label="Loading practice workspace"
      >
        <Skeleton className="h-8 w-48" />
        <Skeleton className="h-5 w-64" />
        <Skeleton className="aspect-square w-full rounded-lg" />
        <Skeleton className="h-10 w-full" />
      </div>
    );
  }

  // Result view (PRD 10.6) replaces the drawing surface.
  if (phase === 'result' && evaluation) {
    return (
      <PracticeResultView
        glyph={glyph || strokeData.characterId}
        evaluation={evaluation}
        saveNote={saveStatusNote(saveStatus)}
        saveError={saveError}
        isSubmitting={isSubmitting}
        hasNextCharacter={hasNextCharacter}
        nextCharacterHref={nextCharacterHref}
        onRetry={onRetry}
      />
    );
  }

  const positionLabel = characterPosition
    ? `Character ${characterPosition.current}/${characterPosition.total}`
    : 'Character';

  return (
    <div className="mx-auto w-full max-w-3xl">
      {/* Workspace header (PRD 10.5) */}
      <header className="mb-6 rounded-lg border bg-card px-4 py-3">
        <div className="flex flex-wrap items-center justify-between gap-2 text-sm text-muted-foreground">
          <span>
            {lessonTitle ? (
              lessonId ? (
                <Link
                  href={`/learn?lessonId=${encodeURIComponent(lessonId)}`}
                  className="underline-offset-2 hover:underline"
                >
                  {lessonTitle}
                </Link>
              ) : (
                lessonTitle
              )
            ) : (
              'Writing Practice'
            )}
          </span>
          <span className="font-medium text-foreground">{positionLabel}</span>
        </div>
        <div className="mt-2 flex items-baseline gap-4">
          <p className="font-serif text-3xl leading-none" aria-hidden="true">
            {glyph || '—'}
          </p>
          <div>
            <p className="text-sm font-medium">
              Character: <span className="font-serif text-lg">{glyph || '—'}</span>
            </p>
            {meaning ? <p className="text-sm text-muted-foreground">Meaning: {meaning}</p> : null}
          </div>
        </div>
        <span className="sr-only">
          Practicing character {glyph || characterId}
          {meaning ? `, meaning ${meaning}` : ''}
        </span>
      </header>

      {/* Character information panel (PRD 10.5) */}
      <CharacterInfoPanel
        glyph={glyph}
        strokeCount={strokeData?.strokeCount ?? 0}
        readings={readings}
        meanings={meaning ? [meaning] : []}
        language={language}
        scriptVariant={scriptVariant}
      />

      {/* Canvas root: imperative control events bubble from here.
          When mode === 'ANIMATION we overlay hanzi-writer (polished
          filled-outline stroke animation) while keeping the canvas in the
          DOM for accessibility and E2E selectors. */}
      <div data-canvas-root className="relative">
        <WritingCanvas
          strokeData={strokeData}
          mode={mode}
          showGuide={showGuide}
          feedbackOverlay={feedbackOverlay}
          onStrokesChange={onStrokesChange}
          highlightStrokeIndex={mode === 'TRACE' ? highlightStrokeIndex : null}
          className={mode === 'ANIMATION' ? 'pointer-events-none opacity-0' : ''}
        />
        {mode === 'ANIMATION' && glyph ? (
          <div className="absolute inset-0 flex items-center justify-center">
            <HanziWriterAnimation
              glyph={glyph}
              scriptVariant={strokeData.scriptVariant}
              width={480}
              height={480}
              autoPlay
            />
          </div>
        ) : null}

        {/* Provenance chip: source · version · validation status.
            Absolute top-right of the writing surface so it shows for
            ANIMATION, TRACE and FREEHAND alike. pointer-events-none (set
            on the chip) keeps it from blocking drawing input. */}
        <div className="pointer-events-none absolute top-2 right-2 z-10">
          <StrokeProvenanceBadge strokeData={strokeData} />
        </div>
      </div>

      {/* Provenance also readable under the canvas (small screens / a11y
          where the top-right chip could crowd the stroke counter). */}
      <div className="mx-auto mt-1.5 flex w-full max-w-[500px] justify-end sm:hidden">
        <StrokeProvenanceBadge strokeData={strokeData} />
      </div>

      {/* Non-canvas stroke order inspection (PRD 13: "offer a non-canvas way
          to inspect stroke order"). Screen readers announce the expected
          stroke sequence without relying on the canvas visualisation. */}
      {strokeData.strokes.length > 0 && (
        <details className="mx-auto mt-4 w-full max-w-[500px] rounded-md border bg-card">
          <summary className="cursor-pointer px-3 py-2 text-sm font-medium text-muted-foreground select-none hover:text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2">
            Stroke order ({strokeData.strokes.length} stroke
            {strokeData.strokes.length === 1 ? '' : 's'})
          </summary>
          <ol className="grid grid-cols-4 gap-2 px-3 pb-3 sm:grid-cols-6 md:grid-cols-8">
            {strokeData.strokes.map((stroke) => (
              <li
                key={stroke.index}
                className="flex flex-col items-center gap-1 rounded-md border bg-muted/40 px-2 py-2 text-center"
              >
                <span className="flex h-7 w-7 items-center justify-center rounded-full bg-primary text-xs font-semibold text-primary-foreground">
                  {stroke.index + 1}
                </span>
                <span className="text-[10px] leading-tight text-muted-foreground">
                  {stroke.directionVerified ? 'Verified' : 'Unverified'}
                </span>
              </li>
            ))}
          </ol>
        </details>
      )}

      {/* Controls outside the canvas (PRD 10.5, 13) */}
      <PracticeControls
        mode={mode}
        showGuide={showGuide}
        strokeCurrent={strokeCurrent}
        strokeTotal={strokeTotal}
        canUndo={strokes.length > 0}
        canSubmit={canSubmit}
        isSubmitting={isSubmitting}
        onModeChange={onModeChange}
        onShowHint={onShowHint}
        onReplay={onReplay}
        onUndo={handleUndo}
        onClear={handleClear}
        onSubmit={onSubmit}
      />

      {/* Shortcut legend for screen readers and small screens */}
      <p className="sr-only">
        Keyboard shortcuts: H shows or hides the hint, R replays the stroke animation, U undoes the
        last stroke, C clears all strokes, Enter submits the attempt, 1 selects Trace mode, 2
        selects Freehand mode.
      </p>
    </div>
  );
}
