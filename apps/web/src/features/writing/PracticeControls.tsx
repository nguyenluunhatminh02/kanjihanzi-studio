"use client";

/**
 * Practice workspace controls (PRD section 10.5).
 *
 * Mode toggle (Trace / Freehand), Show Hint / Replay / Undo / Clear buttons
 * with keyboard shortcuts, live stroke counter ("Stroke: 2 / 4") and Submit.
 * Buttons live outside the canvas so they stay keyboard-reachable (PRD 13).
 */

import type { WorkspaceMode } from "./usePracticeSession";
import { Button } from "@/components/ui";

export interface PracticeControlsProps {
  mode: WorkspaceMode;
  showGuide: boolean;
  strokeCurrent: number;
  strokeTotal: number;
  canUndo: boolean;
  canSubmit: boolean;
  isSubmitting: boolean;
  onModeChange: (mode: WorkspaceMode) => void;
  onShowHint: () => void;
  onReplay: () => void;
  onUndo: () => void;
  onClear: () => void;
  onSubmit: () => void;
}

/** Keyboard shortcut hints rendered inside each control (PRD 13). */
const SHORTCUTS = {
  hint: "H",
  replay: "R",
  undo: "U",
  clear: "C",
  submit: "Enter",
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
  onModeChange,
  onShowHint,
  onReplay,
  onUndo,
  onClear,
  onSubmit,
}: PracticeControlsProps) {
  return (
    <div className="mx-auto mt-6 w-full max-w-[500px]">
      {/* Mode toggle (PRD 10.5: Mode: [Trace] [Freehand]) */}
      <div
        className="mb-4 flex items-center gap-2"
        role="group"
        aria-label="Practice mode"
      >
        <span className="text-sm font-medium text-muted-foreground">Mode:</span>
        <div className="flex rounded-md border" role="radiogroup">
          <button
            type="button"
            role="radio"
            aria-checked={mode === "TRACE"}
            onClick={() => onModeChange("TRACE")}
            className={`px-3 py-1.5 text-sm font-medium transition-colors ${
              mode === "TRACE"
                ? "bg-primary text-primary-foreground"
                : "bg-background hover:bg-muted"
            } rounded-l-md`}
          >
            Trace
          </button>
          <button
            type="button"
            role="radio"
            aria-checked={mode === "FREEHAND"}
            onClick={() => onModeChange("FREEHAND")}
            className={`px-3 py-1.5 text-sm font-medium transition-colors ${
              mode === "FREEHAND"
                ? "bg-primary text-primary-foreground"
                : "bg-background hover:bg-muted"
            } rounded-r-md border-l`}
          >
            Freehand
          </button>
        </div>
      </div>

      {/* Action buttons (PRD 10.5) */}
      <div className="flex flex-wrap gap-2" role="group" aria-label="Canvas tools">
        <Button
          type="button"
          variant="outline"
          size="sm"
          onClick={onShowHint}
          aria-pressed={showGuide}
          aria-label="Show hint"
        >
          {showGuide ? "Hide Hint" : "Show Hint"}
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

      {/* Stroke counter (PRD 10.5: Stroke: 2 / 4) */}
      <p
        className="mt-4 text-sm text-muted-foreground tabular-nums"
        aria-live="polite"
        aria-label={`Stroke ${strokeCurrent} of ${strokeTotal}`}
      >
        Stroke: {strokeCurrent} / {strokeTotal}
      </p>

      {/* Submit */}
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
    </div>
  );
}
