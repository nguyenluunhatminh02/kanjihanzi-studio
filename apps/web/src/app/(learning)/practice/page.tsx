'use client';

/**
 * Writing Practice page (PRD sections 10.5, 16).
 * Loads the Canvas Engine only on this route via dynamic import with ssr: false.
 */

import dynamic from 'next/dynamic';
import { useCallback, useMemo, useState } from 'react';
import type { CharacterStrokeData, UserStroke } from '@kanjihanzi/shared';
import type { CanvasMode, FeedbackOverlay, WritingCanvasProps } from '@/canvas/types';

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

/** Sample character: 一 (U+4E00) — single horizontal stroke. */
const SAMPLE_STROKE_DATA: CharacterStrokeData = {
  characterId: 'sample-ichi',
  scriptVariant: 'JAPANESE_KANJI',
  writingStandard: 'JIS X 0208',
  datasetVersion: 'demo-0.1.0',
  coordinateSystem: { width: 1024, height: 1024 },
  strokeCount: 1,
  strokes: [
    {
      index: 0,
      centerline: [
        { x: 0.15, y: 0.5 },
        { x: 0.3, y: 0.5 },
        { x: 0.5, y: 0.5 },
        { x: 0.7, y: 0.5 },
        { x: 0.85, y: 0.5 },
      ],
      startAnchor: { x: 0.15, y: 0.5 },
      endAnchor: { x: 0.85, y: 0.5 },
      directionVerified: true,
      qualityStatus: 'VERIFIED',
    },
  ],
};

const MODE_OPTIONS: { value: CanvasMode; label: string }[] = [
  { value: 'ANIMATION', label: 'Animation' },
  { value: 'TRACE', label: 'Trace' },
  { value: 'FREEHAND', label: 'Freehand' },
];

export default function PracticePage() {
  // Default to Animation so the canvas immediately plays the stroke-order
  // demo for the starter character instead of loading as a blank grid.
  const [mode, setMode] = useState<CanvasMode>('ANIMATION');
  const [showGuide, setShowGuide] = useState(true);
  const [strokes, setStrokes] = useState<UserStroke[]>([]);
  const [feedbackOverlay, setFeedbackOverlay] = useState<FeedbackOverlay | null>(null);

  const strokeData = useMemo(() => SAMPLE_STROKE_DATA, []);

  const handleStrokesChange = useCallback((next: UserStroke[]) => {
    setStrokes(next);
    // Clear stale feedback when the learner redraws.
    setFeedbackOverlay(null);
  }, []);

  const handleUndo = useCallback(() => {
    const container = document.querySelector<HTMLElement>('[data-canvas-root]');
    container?.dispatchEvent(new CustomEvent('canvas:undo'));
  }, []);

  const handleClear = useCallback(() => {
    const container = document.querySelector<HTMLElement>('[data-canvas-root]');
    container?.dispatchEvent(new CustomEvent('canvas:clear'));
  }, []);

  const handleReplay = useCallback(() => {
    const container = document.querySelector<HTMLElement>('[data-canvas-root]');
    container?.dispatchEvent(new CustomEvent('canvas:replay'));
  }, []);

  return (
    <div className="container mx-auto px-4 py-8 max-w-3xl">
      <header className="mb-6">
        <h1 className="text-3xl font-bold">Writing Practice</h1>
        <p className="mt-2 text-muted-foreground">
          Practice writing characters with stroke-order animation, tracing, or freehand recall.
        </p>
      </header>

      {/* Mode selector */}
      <div
        className="mb-4 flex flex-wrap items-center gap-2"
        role="group"
        aria-label="Practice mode"
      >
        {MODE_OPTIONS.map((opt) => (
          <button
            key={opt.value}
            type="button"
            onClick={() => setMode(opt.value)}
            aria-pressed={mode === opt.value}
            className={`px-3 py-1.5 text-sm rounded-md border transition-colors ${
              mode === opt.value
                ? 'bg-primary text-primary-foreground border-primary'
                : 'bg-background hover:bg-muted border-border'
            }`}
          >
            {opt.label}
          </button>
        ))}
      </div>

      {/* Guide toggle (hidden reference outline) */}
      <label className="mb-4 flex items-center gap-2 text-sm">
        <input
          type="checkbox"
          checked={showGuide}
          onChange={(e) => setShowGuide(e.target.checked)}
          className="h-4 w-4 rounded border-input"
        />
        Show reference guide
      </label>

      {/* Which character is on the canvas right now */}
      <p className="mb-3 text-sm text-muted-foreground">
        Practicing{' '}
        <span className="font-semibold text-foreground">一</span> — watch the stroke-order
        animation, then trace or write it freehand.
      </p>

      {/* Canvas root: imperative control events bubble from here */}
      <div data-canvas-root>
        <WritingCanvas
          strokeData={strokeData}
          mode={mode}
          showGuide={showGuide}
          feedbackOverlay={feedbackOverlay}
          onStrokesChange={handleStrokesChange}
        />
      </div>

      {/* Controls outside the canvas (PRD 13 a11y) */}
      <div className="mt-4 flex flex-wrap gap-2">
        <button
          type="button"
          onClick={handleUndo}
          disabled={strokes.length === 0}
          className="px-3 py-1.5 text-sm rounded-md border bg-background hover:bg-muted disabled:opacity-50 disabled:cursor-not-allowed"
        >
          Undo stroke
        </button>
        <button
          type="button"
          onClick={handleClear}
          disabled={strokes.length === 0}
          className="px-3 py-1.5 text-sm rounded-md border bg-background hover:bg-muted disabled:opacity-50 disabled:cursor-not-allowed"
        >
          Clear all
        </button>
        <button
          type="button"
          onClick={handleReplay}
          className="px-3 py-1.5 text-sm rounded-md border bg-background hover:bg-muted"
        >
          Replay animation
        </button>
      </div>

      {/* Status */}
      <p className="mt-3 text-sm text-muted-foreground" aria-live="polite">
        {strokes.length === 0
          ? 'No strokes drawn yet.'
          : `${strokes.length} stroke${strokes.length === 1 ? '' : 's'} recorded.`}
      </p>
    </div>
  );
}
