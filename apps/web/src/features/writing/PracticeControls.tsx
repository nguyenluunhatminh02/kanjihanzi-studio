'use client';

/**
 * Practice workspace controls (PRD section 10.5).
 *
 * Mode toggle (Animation / Trace / Freehand), mode-specific action buttons
 * with keyboard shortcuts, live stroke counter and Submit.
 * Buttons live outside the canvas so they stay keyboard-reachable (PRD 13).
 *
 * Strict mode separation:
 * - ANIMATION: Play/Pause/Replay/Speed controls only (read-only, no drawing)
 * - TRACE: Hint/Replay/Undo(current stroke)/Clear + stroke progress
 * - FREEHAND: Hint/Replay/Undo/Clear + submit
 */

import type { WorkspaceMode } from './usePracticeSession';
import { Button } from '@/components/ui';
import type { AnimationSpeed } from '@/canvas/animation/types';

export interface PracticeControlsProps {
  mode: WorkspaceMode;
  showGuide: boolean;
  strokeCurrent: number;
  strokeTotal: number;
  canUndo: boolean;
  canSubmit: boolean;
  isSubmitting: boolean;
  /** Animation playback state (only used in ANIMATION mode). */
  animationState?: {
    isPlaying: boolean;
    speed: AnimationSpeed;
  };
  onModeChange: (mode: WorkspaceMode) => void;
  onShowHint: () => void;
  onReplay: () => void;
  onUndo: () => void;
  onClear: () => void;
  onSubmit: () => void;
  /** Animation controls (only used in ANIMATION mode). */
  onPlay?: () => void;
  onPause?: () => void;
  onSpeedChange?: (speed: AnimationSpeed) => void;
}

/** Keyboard shortcut hints rendered inside each control (PRD 13). */
const SHORTCUTS = {
  hint: 'H',
  replay: 'R',
  undo: 'U',
  clear: 'C',
  submit: 'Enter',
  play: 'Space',
  speed: 'S',
} as const;

function ShortcutKey({ children }: { children: string }) {
  return (
    <kbd
      aria-hidden="true"
      className="ml-1.5 hidden rounded border border-border bg-background px-1 py-0.5 text-[10px] font-normal text-muted-foreground sm:inline"
    >
      {children}
    </kbd>
  );
}

export function PracticeControls({
  mode,
  showGuide,
  strokeCurrent,
  strokeTotal,
  canUndo,
  canSubmit,
  isSubmitting,
  animationState,
  onModeChange,
  onShowHint,
  onReplay,
  onUndo,
  onClear,
  onSubmit,
  onPlay,
  onPause,
  onSpeedChange,
}: PracticeControlsProps) {
  const isAnimationMode = mode === 'ANIMATION';
  const isTraceMode = mode === 'TRACE';
  const isFreehandMode = mode === 'FREEHAND';

  // Speed options for animation mode
  const speedOptions: AnimationSpeed[] = [0.5, 1, 2];
  const currentSpeed = animationState?.speed ?? 1;

  const handleSpeedCycle = () => {
    if (!onSpeedChange) return;
    const currentIndex = speedOptions.indexOf(currentSpeed);
    const nextIndex = (currentIndex + 1) % speedOptions.length;
    onSpeedChange(speedOptions[nextIndex]!);
  };

  return (
    <div className="mx-auto mt-6 w-full max-w-[500px]">
      {/* Mode toggle (PRD 10.5: Mode: [Animation] [Trace] [Freehand]) */}
      <div className="mb-4 flex items-center gap-2" role="group" aria-label="Practice mode">
        <span className="text-sm font-medium text-muted-foreground">Mode:</span>
        <div className="flex rounded-md border" role="radiogroup" aria-label="Practice mode">
          <button
            type="button"
            role="radio"
            aria-checked={isAnimationMode}
            onClick={() => onModeChange('ANIMATION')}
            className={`px-3 py-1.5 text-sm font-medium transition-colors ${
              isAnimationMode
                ? 'bg-primary text-primary-foreground'
                : 'bg-background hover:bg-muted'
            } rounded-l-md`}
          >
            Animation
          </button>
          <button
            type="button"
            role="radio"
            aria-checked={isTraceMode}
            onClick={() => onModeChange('TRACE')}
            className={`px-3 py-1.5 text-sm font-medium transition-colors ${
              isTraceMode
                ? 'bg-primary text-primary-foreground'
                : 'bg-background hover:bg-muted'
            } border-l`}
          >
            Trace
          </button>
          <button
            type="button"
            role="radio"
            aria-checked={isFreehandMode}
            onClick={() => onModeChange('FREEHAND')}
            className={`px-3 py-1.5 text-sm font-medium transition-colors ${
              isFreehandMode
                ? 'bg-primary text-primary-foreground'
                : 'bg-background hover:bg-muted'
            } rounded-r-md border-l`}
          >
            Freehand
          </button>
        </div>
      </div>

      {/* Action buttons — mode-specific (PRD 10.5, strict mode separation) */}
      {isAnimationMode ? (
        /* ANIMATION mode: Play/Pause/Replay/Speed controls only */
        <div className="flex flex-wrap gap-2" role="group" aria-label="Animation controls">
          {animationState?.isPlaying ? (
            <Button
              type="button"
              variant="outline"
              size="sm"
              onClick={onPause}
              aria-label="Pause animation"
            >
              Pause
              <ShortcutKey>{SHORTCUTS.play}</ShortcutKey>
            </Button>
          ) : (
            <Button
              type="button"
              variant="outline"
              size="sm"
              onClick={onPlay}
              aria-label="Play animation"
            >
              Play
              <ShortcutKey>{SHORTCUTS.play}</ShortcutKey>
            </Button>
          )}
          <Button
            type="button"
            variant="outline"
            size="sm"
            onClick={onReplay}
            aria-label="Replay animation from start"
          >
            Replay
            <ShortcutKey>{SHORTCUTS.replay}</ShortcutKey>
          </Button>
          <Button
            type="button"
            variant="outline"
            size="sm"
            onClick={handleSpeedCycle}
            aria-label={`Playback speed: ${currentSpeed}x. Click to cycle.`}
          >
            {currentSpeed}x
            <ShortcutKey>{SHORTCUTS.speed}</ShortcutKey>
          </Button>
        </div>
      ) : (
        /* TRACE and FREEHAND modes: Hint/Replay/Undo/Clear */
        <div className="flex flex-wrap gap-2" role="group" aria-label="Canvas tools">
          <Button
            type="button"
            variant="outline"
            size="sm"
            onClick={onShowHint}
            aria-pressed={showGuide}
            aria-label="Show hint"
          >
            {showGuide ? 'Hide Hint' : 'Show Hint'}
            <ShortcutKey>{SHORTCUTS.hint}</ShortcutKey>
          </Button>
          <Button
            type="button"
            variant="outline"
            size="sm"
            onClick={onReplay}
            aria-label="Replay stroke animation"
          >
            Replay
            <ShortcutKey>{SHORTCUTS.replay}</ShortcutKey>
          </Button>
          <Button
            type="button"
            variant="outline"
            size="sm"
            onClick={onUndo}
            disabled={!canUndo}
            aria-label="Undo last stroke"
          >
            Undo
            <ShortcutKey>{SHORTCUTS.undo}</ShortcutKey>
          </Button>
          <Button
            type="button"
            variant="outline"
            size="sm"
            onClick={onClear}
            disabled={!canUndo}
            aria-label="Clear all strokes"
          >
            Clear
            <ShortcutKey>{SHORTCUTS.clear}</ShortcutKey>
          </Button>
        </div>
      )}

      {/* Stroke counter (PRD 10.5: Stroke: 2 / 4) — hidden in ANIMATION mode */}
      {!isAnimationMode && (
        <p
          className="mt-4 text-sm text-muted-foreground tabular-nums"
          aria-live="polite"
          aria-label={`Stroke ${strokeCurrent} of ${strokeTotal}`}
        >
          Stroke: {strokeCurrent} / {strokeTotal}
        </p>
      )}

      {/* Submit — only in TRACE and FREEHAND modes */}
      {!isAnimationMode && (
        <div className="mt-4 flex justify-end">
          <Button
            type="button"
            onClick={onSubmit}
            disabled={!canSubmit || isSubmitting}
            loading={isSubmitting}
            aria-label="Submit writing attempt"
          >
            Submit
            <ShortcutKey>{SHORTCUTS.submit}</ShortcutKey>
          </Button>
        </div>
      )}
    </div>
  );
}
