'use client';

/**
 * Guided writing workspace for sentence practice sessions.
 *
 * Desktop layout: left sidebar (sentence + character sequence), center (canvas),
 * right panel (glyph info + controls).
 * Mobile layout: stacked vertically.
 *
 * Reuses WritingCanvas from features/writing (dynamic import ssr:false).
 * Does NOT fork the evaluator — uses existing canvas engine as-is.
 */

import dynamic from 'next/dynamic';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { useCallback, useMemo } from 'react';
import type { CharacterStrokeData } from '@kanjihanzi/shared';
import type { UserStroke } from '@kanjihanzi/shared';
import type { AttemptEvaluation } from '@/canvas/evaluators';
import type { SaveStatus, WorkspaceMode, WorkspacePhase } from '@/features/writing';
import { Skeleton } from '@/components/ui';
import { CharacterInfoPanel } from '@/features/writing/CharacterInfoPanel';
import { PracticeControls } from '@/features/writing/PracticeControls';
import { PracticeResultView } from '@/features/writing/PracticeResultView';
import { PracticeProgress } from './PracticeProgress';
import { StrokeFeedback } from './StrokeFeedback';
import { StrokeInstruction } from './StrokeInstruction';
import { buildCharacterSequence, getCharacterOrdinal } from '../sequence';
import { dispatchCanvasCommand } from '../hooks/usePracticeSessionSentence';
import type { TraceModeState } from '../traceMode';

// Canvas Engine is practice-only; keep it out of the shared bundle.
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

export interface SentenceCharacter {
  position: number;
  character: string;
  characterId?: string | null;
  practiceStatus: string;
  strokeDataStatus: string;
}

export interface PracticeWorkspaceProps {
  sessionId: string;
  /** Original sentence text. */
  originalText: string;
  /** All characters in the session. */
  characters: SentenceCharacter[];
  /** Current character position (zero-based). */
  currentPosition: number;
  /** Current character row. */
  currentCharacter: SentenceCharacter | null;
  /** Resolved characterId for stroke data loading. */
  characterId: string | null;
  /** True when the character is unsupported (no stroke data). */
  isUnsupported: boolean;
  /** Stroke geometry for the current character. */
  strokeData: CharacterStrokeData | null;
  /**
   * True when the stroke asset fetch failed (404/corrupt) — the canvas must
   * NOT spin forever on a null strokeData in this case.
   */
  strokeDataError?: boolean;
  /** Retry the failed stroke asset fetch. */
  onRetryStrokeData?: () => void;
  /** Loading state. */
  isLoading: boolean;
  /** Error message. */
  errorMessage: string | null;
  /** Current canvas mode. */
  mode: WorkspaceMode;
  setMode: (mode: WorkspaceMode) => void;
  /** Show guide overlay. */
  showGuide: boolean;
  toggleGuide: () => void;
  showHint: () => void;
  replayAnimation: () => void;
  /** Completed user strokes. */
  strokes: UserStroke[];
  onStrokesChange: (strokes: UserStroke[]) => void;
  /** Stroke count label. */
  strokeCountLabel: { current: number; total: number };
  /** Can submit the current character. */
  canSubmit: boolean;
  /** Workspace lifecycle: drawing vs evaluation result. */
  phase: WorkspacePhase;
  /** Evaluation result of the last submit (null until evaluated). */
  evaluation: AttemptEvaluation | null;
  /** Attempt save status (server ledger / guest store). */
  saveStatus: SaveStatus;
  /** Attempt save error. */
  saveError: string | null;
  /** Submit pipeline running (evaluate + save + complete). */
  isCompleting: boolean;
  /** Complete-character API error. */
  completeError: string | null;
  /**
   * Evaluate + save + complete (PASSED only). Resolves true only after a
   * successful completion — callers may auto-advance on true.
   */
  submit: () => Promise<boolean>;
  /** Reset drawing + evaluation state (retry). */
  resetAttempt: () => void;
  /** Auto-advance preference. */
  autoAdvance: boolean;
  setAutoAdvance: (value: boolean) => void;
  /** Progress. */
  progress: {
    completed: number;
    total: number;
    practiceable: number;
    unsupported: number;
    percent: number;
  } | null;
  /** Trace mode state (expected stroke index, passed strokes, feedback). */
  traceState: TraceModeState;
  /** Session language for lang attributes — never inferred from glyph length. */
  language: 'ja' | 'zh' | null;
  /** Next practiceable position. */
  nextPosition: number | null;
  /** Previous practiceable position (null when at the first practiceable character). */
  prevPosition: number | null;
  /** True when all practiceable characters are completed. */
  isSentenceComplete: boolean;
}

/** Human-readable save status note for the result view (mirrors writing workspace). */
function saveStatusNote(status: SaveStatus): string | null {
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
  sessionId,
  originalText,
  characters,
  currentPosition,
  currentCharacter,
  characterId,
  isUnsupported,
  strokeData,
  strokeDataError,
  onRetryStrokeData,
  isLoading,
  errorMessage,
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
  traceState,
  language,
  nextPosition,
  prevPosition,
  isSentenceComplete,
}: PracticeWorkspaceProps) {
  const router = useRouter();

  const handleUndo = useCallback(() => {
    dispatchCanvasCommand('undo');
  }, []);

  const handleClear = useCallback(() => {
    dispatchCanvasCommand('clear');
  }, []);

  const handleSubmit = useCallback(async () => {
    // Auto-advance only after a successful completion (PASSED + API ok).
    const success = await submit();
    if (success && autoAdvance && nextPosition !== null) {
      // Navigate to the next practiceable character.
      router.push(`/practice/sentence/${sessionId}/character/${nextPosition}`);
    }
  }, [submit, autoAdvance, nextPosition, router, sessionId]);

  const handleSkip = useCallback(() => {
    if (nextPosition !== null) {
      router.push(`/practice/sentence/${sessionId}/character/${nextPosition}`);
    }
  }, [nextPosition, router, sessionId]);

  const currentStrokeIndex = mode === 'TRACE' ? traceState.expectedStrokeIndex : strokes.length;

  // Character sequence for the sidebar.
  // isCurrent must key off char.position — characters excludes punctuation so
  // array index !== position (see ../sequence.ts).
  const characterSequence = useMemo(
    () => buildCharacterSequence(characters, currentPosition, sessionId),
    [characters, currentPosition, sessionId],
  );

  // 1-based ordinal within the practiceable sequence (punctuation gaps mean
  // currentPosition + 1 overshoots; unsupported rows are not counted).
  const { ordinal, total } = useMemo(
    () => getCharacterOrdinal(characters, currentPosition),
    [characters, currentPosition],
  );

  if (isLoading) {
    return (
      <div className="container mx-auto px-4 py-8">
        <div className="grid gap-6 lg:grid-cols-[280px_1fr_320px]">
          <div className="space-y-4">
            <Skeleton className="h-8 w-full" />
            <Skeleton className="h-64 w-full" />
          </div>
          <div className="space-y-4">
            <Skeleton className="aspect-square w-full max-w-[500px] mx-auto" />
            <Skeleton className="h-10 w-full" />
          </div>
          <div className="space-y-4">
            <Skeleton className="h-32 w-full" />
            <Skeleton className="h-48 w-full" />
          </div>
        </div>
      </div>
    );
  }

  if (errorMessage) {
    return (
      <div className="container mx-auto px-4 py-8">
        <div
          role="alert"
          className="mx-auto max-w-2xl rounded-lg border border-destructive/30 bg-destructive/10 p-6 text-sm text-destructive"
        >
          <h2 className="mb-2 text-base font-semibold">Practice session unavailable</h2>
          <p>{errorMessage}</p>
          <p className="mt-2 text-muted-foreground">
            Try again in a moment, or return to the sentence list.
          </p>
        </div>
      </div>
    );
  }

  // The result view replaces the drawing surface, but it must take priority
  // over the celebration screen so the learner still sees their final score.
  const showResult = phase === 'result' && evaluation !== null;

  if (isSentenceComplete && !showResult) {
    return (
      <div className="container mx-auto px-4 py-8">
        <div className="mx-auto max-w-2xl rounded-lg border bg-card p-8 text-center">
          <div className="mb-4 text-5xl">🎉</div>
          <h2 className="mb-2 text-2xl font-bold">Completed all supported characters</h2>
          <p className="mb-6 text-muted-foreground">
            You have practiced every character in this sentence that has stroke data.
            {progress && progress.unsupported > 0 && (
              <>
                {' '}
                {progress.unsupported} unsupported{' '}
                {progress.unsupported === 1 ? 'character was' : 'characters were'} skipped.
              </>
            )}
          </p>
          <Link
            href={`/practice/sentence?session=${sessionId}`}
            className="inline-flex items-center justify-center rounded-md bg-primary px-4 py-2 text-sm font-medium text-primary-foreground hover:bg-primary/90"
          >
            Back to Sentence
          </Link>
        </div>
      </div>
    );
  }

  if (isUnsupported || !currentCharacter) {
    return (
      <div className="container mx-auto px-4 py-8">
        <div className="mx-auto max-w-2xl rounded-lg border bg-card p-8 text-center">
          <h2 className="mb-2 text-xl font-semibold">Unsupported Character</h2>
          <p className="mb-6 text-muted-foreground">
            This character does not have stroke data available for practice.
          </p>
          {nextPosition !== null ? (
            <button
              type="button"
              onClick={handleSkip}
              className="inline-flex items-center justify-center rounded-md bg-primary px-4 py-2 text-sm font-medium text-primary-foreground hover:bg-primary/90"
            >
              Skip to Next Character
            </button>
          ) : (
            <Link
              href={`/practice/sentence?session=${sessionId}`}
              className="inline-flex items-center justify-center rounded-md bg-primary px-4 py-2 text-sm font-medium text-primary-foreground hover:bg-primary/90"
            >
              Back to Sentence
            </Link>
          )}
        </div>
      </div>
    );
  }

  // Stroke asset failed to load (404 / corrupt JSON). Without this the canvas
  // sits on its "Loading character…" overlay forever — show a real error with
  // retry instead.
  if (strokeDataError && !strokeData) {
    return (
      <div className="container mx-auto px-4 py-8">
        <div
          role="alert"
          className="mx-auto max-w-2xl rounded-lg border border-destructive/30 bg-destructive/10 p-6 text-sm text-destructive"
        >
          <h2 className="mb-2 text-base font-semibold">Stroke data unavailable</h2>
          <p>
            We couldn&apos;t load the stroke guide for “
            {currentCharacter.character}”. The asset may be missing or corrupt.
          </p>
          <div className="mt-4 flex flex-wrap gap-3">
            <button
              type="button"
              onClick={() => onRetryStrokeData?.()}
              className="inline-flex items-center justify-center rounded-md bg-primary px-4 py-2 text-sm font-medium text-primary-foreground hover:bg-primary/90"
            >
              Retry
            </button>
            {nextPosition !== null ? (
              <button
                type="button"
                onClick={handleSkip}
                className="inline-flex items-center justify-center rounded-md border border-border bg-background px-4 py-2 text-sm font-medium hover:bg-muted"
              >
                Skip to Next Character
              </button>
            ) : (
              <Link
                href={`/practice/sentence?session=${sessionId}`}
                className="inline-flex items-center justify-center rounded-md border border-border bg-background px-4 py-2 text-sm font-medium hover:bg-muted"
              >
                Back to Sentence
              </Link>
            )}
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="container mx-auto px-4 py-8">
      <div className="grid gap-6 lg:grid-cols-[280px_1fr_320px]">
        {/* Left sidebar: sentence + character sequence (desktop) */}
        <aside className="space-y-4 lg:sticky lg:top-8 lg:self-start">
          <div className="rounded-lg border bg-card p-4">
            <h3 className="mb-2 text-sm font-medium text-muted-foreground">Sentence</h3>
            <p
              className="text-lg leading-relaxed"
              lang={language ?? 'zh'}
            >
              {originalText}
            </p>
          </div>

          <div className="rounded-lg border bg-card p-4">
            <h3 className="mb-3 text-sm font-medium text-muted-foreground">Characters</h3>
            <div className="flex flex-wrap gap-2">
              {characterSequence.map((char) => (
                <Link
                  key={char.position}
                  href={char.href}
                  className={`flex h-10 w-10 items-center justify-center rounded-md border text-lg font-serif transition-colors ${
                    char.isCurrent
                      ? 'border-primary bg-primary text-primary-foreground'
                      : char.practiceStatus === 'COMPLETED'
                        ? 'border-green-500 bg-green-50 text-green-900 dark:bg-green-950 dark:text-green-100'
                        : char.practiceStatus === 'UNSUPPORTED'
                          ? 'border-muted bg-muted text-muted-foreground'
                          : 'border-border bg-background hover:bg-muted'
                  }`}
                  aria-current={char.isCurrent ? 'step' : undefined}
                  title={`Position ${char.position + 1}: ${char.character}`}
                >
                  {char.character}
                </Link>
              ))}
            </div>
            <div className="mt-3 flex gap-2">
              {prevPosition !== null && (
                <Link
                  href={`/practice/sentence/${sessionId}/character/${prevPosition}`}
                  className="flex-1 rounded-md border bg-background px-3 py-1.5 text-center text-sm hover:bg-muted"
                >
                  ← Prev
                </Link>
              )}
              {nextPosition !== null && (
                <Link
                  href={`/practice/sentence/${sessionId}/character/${nextPosition}`}
                  className="flex-1 rounded-md border bg-background px-3 py-1.5 text-center text-sm hover:bg-muted"
                >
                  Next →
                </Link>
              )}
            </div>
          </div>

          {progress && (
            <PracticeProgress
              completed={progress.completed}
              practiceable={progress.practiceable}
              unsupported={progress.unsupported}
              percent={progress.percent}
            />
          )}
        </aside>

        {/* Center: canvas (drawing phase) or evaluation result view */}
        <main className="space-y-4">
          {showResult && evaluation ? (
            <PracticeResultView
              glyph={currentCharacter.character}
              evaluation={evaluation}
              saveNote={saveStatusNote(saveStatus)}
              saveError={saveError ?? completeError}
              isSubmitting={isCompleting}
              hasNextCharacter={nextPosition !== null}
              nextCharacterHref={
                nextPosition !== null
                  ? `/practice/sentence/${sessionId}/character/${nextPosition}`
                  : null
              }
              onRetry={resetAttempt}
            />
          ) : (
            <>
              {/* Character information panel with sentence position */}
              <CharacterInfoPanel
                glyph={currentCharacter.character}
                strokeCount={strokeData?.strokeCount ?? 0}
                language={language === 'ja' ? 'JAPANESE' : language === 'zh' ? 'CHINESE' : undefined}
                scriptVariant={strokeData?.scriptVariant}
              />

              <div data-canvas-root className="relative">
                <WritingCanvas
                  strokeData={strokeData}
                  mode={mode}
                  showGuide={showGuide}
                  onStrokesChange={onStrokesChange}
                  highlightStrokeIndex={mode === 'TRACE' ? traceState.expectedStrokeIndex : null}
                  className={mode === 'ANIMATION' ? 'pointer-events-none opacity-0' : ''}
                />
                {mode === 'ANIMATION' && currentCharacter.character ? (
                  <div className="absolute inset-0 flex items-center justify-center">
                    <HanziWriterAnimation
                      glyph={currentCharacter.character}
                      scriptVariant={strokeData?.scriptVariant ?? 'CHINESE_SIMPLIFIED'}
                      width={480}
                      height={480}
                      autoPlay
                    />
                  </div>
                ) : null}
              </div>

              <PracticeControls
                mode={mode}
                showGuide={showGuide}
                strokeCurrent={strokeCountLabel.current}
                strokeTotal={strokeCountLabel.total}
                canUndo={strokes.length > 0}
                canSubmit={canSubmit}
                isSubmitting={isCompleting}
                onModeChange={setMode}
                onShowHint={showHint}
                onReplay={replayAnimation}
                onUndo={handleUndo}
                onClear={handleClear}
                onSubmit={() => void handleSubmit()}
              />

              <StrokeFeedback
                errorMessage={traceState.feedback ?? completeError}
                isCompleting={isCompleting}
              />
            </>
          )}

          {/* Mobile: character sequence */}
          <div className="lg:hidden">
            <div className="rounded-lg border bg-card p-4">
              <h3 className="mb-3 text-sm font-medium text-muted-foreground">Characters</h3>
              <div className="flex gap-2 overflow-x-auto pb-2">
                {characterSequence.map((char) => (
                  <Link
                    key={char.position}
                    href={char.href}
                    className={`flex h-10 w-10 flex-shrink-0 items-center justify-center rounded-md border text-lg font-serif transition-colors ${
                      char.isCurrent
                        ? 'border-primary bg-primary text-primary-foreground'
                        : char.practiceStatus === 'COMPLETED'
                          ? 'border-green-500 bg-green-50 text-green-900 dark:bg-green-950 dark:text-green-100'
                          : char.practiceStatus === 'UNSUPPORTED'
                            ? 'border-muted bg-muted text-muted-foreground'
                            : 'border-border bg-background hover:bg-muted'
                    }`}
                    aria-current={char.isCurrent ? 'step' : undefined}
                  >
                    {char.character}
                  </Link>
                ))}
              </div>
            </div>
          </div>
        </main>

        {/* Right panel: glyph info + stroke instruction (desktop) */}
        <aside className="space-y-4 lg:sticky lg:top-8 lg:self-start">
          <div className="rounded-lg border bg-card p-4">
            <div className="mb-4 text-center">
              <p className="text-5xl font-serif" aria-hidden="true">
                {currentCharacter.character}
              </p>
              <p className="mt-2 text-sm text-muted-foreground">
                Position {ordinal} of {total}
              </p>
            </div>

            {strokeData && (
              <div className="space-y-2 text-sm">
                <div className="flex justify-between">
                  <span className="text-muted-foreground">Strokes:</span>
                  <span className="font-medium tabular-nums">{strokeData.strokeCount}</span>
                </div>
                {strokeData.sourceName && (
                  <div className="flex justify-between">
                    <span className="text-muted-foreground">Source:</span>
                    <span className="font-medium">{strokeData.sourceName}</span>
                  </div>
                )}
              </div>
            )}
          </div>

          {strokeData && (
            <StrokeInstruction strokeData={strokeData} currentStrokeIndex={currentStrokeIndex} />
          )}

          <div className="rounded-lg border bg-card p-4">
            <label className="flex items-center gap-2 text-sm">
              <input
                type="checkbox"
                checked={autoAdvance}
                onChange={(e) => setAutoAdvance(e.target.checked)}
                className="rounded border-border"
              />
              <span>Auto-advance to next character</span>
            </label>
          </div>
        </aside>
      </div>
    </div>
  );
}
