"use client";

/**
 * WritingCanvas — core interactive writing surface (PRD section 16).
 *
 * Layered rendering on a single canvas (grid, reference, completed strokes,
 * active stroke, feedback) with DPR scaling, ResizeObserver, requestAnimationFrame
 * loop, touch-action none on the canvas only, setPointerCapture and
 * pointercancel handling.
 *
 * High-frequency pointer data stays in refs (InputController + CanvasEngine);
 * React state only receives completed-stroke commits via onStrokesChange.
 *
 * Intended for dynamic import from the practice page with ssr: false.
 */

import { useCallback, useEffect, useRef, useState } from "react";
import { useCanvas, useStrokeOperations } from "./hooks/useCanvas";
import type {
  CanvasMode,
  FeedbackOverlay,
  UserStroke,
  WritingCanvasProps,
} from "./types";

export function WritingCanvas({
  strokeData,
  mode,
  showGuide,
  feedbackOverlay,
  onStrokesChange,
  className = "",
  disabled = false,
}: WritingCanvasProps) {
  // Latest callback without re-binding the input controller.
  const onStrokesChangeRef = useRef(onStrokesChange);
  onStrokesChangeRef.current = onStrokesChange;

  // Completed strokes mirrored for lightweight badge UI (commit frequency only).
  const [completedCount, setCompletedCount] = useState(0);

  const handleStrokesChange = useCallback((strokes: UserStroke[]) => {
    setCompletedCount(strokes.length);
    onStrokesChangeRef.current?.(strokes);
  }, []);

  const { canvasRef, containerRef, engine, input } = useCanvas({
    enabled: !disabled,
    onStrokesChange: handleStrokesChange,
    inputOptions: {
      onStrokeEnd: () => {
        // Count is updated via onStrokesChange from the hook bridge.
      },
    },
  });

  const { undo, clear } = useStrokeOperations(
    input,
    engine,
    handleStrokesChange,
  );

  // Sync props → engine (identity-safe; engine invalidates only on change)
  useEffect(() => {
    engine?.setStrokeData(strokeData);
  }, [engine, strokeData]);

  useEffect(() => {
    engine?.setMode(mode);
  }, [engine, mode]);

  useEffect(() => {
    engine?.setShowGuide(showGuide);
  }, [engine, showGuide]);

  useEffect(() => {
    engine?.setFeedbackOverlay(feedbackOverlay ?? null);
  }, [engine, feedbackOverlay]);

  // Reset strokes when the practice character changes.
  useEffect(() => {
    setCompletedCount(0);
    input?.clear();
    engine?.clearStrokes();
    onStrokesChangeRef.current?.([]);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [strokeData?.characterId]);

  // Auto-play / pause when mode changes.
  useEffect(() => {
    if (!engine) return;
    if (mode === "ANIMATION") {
      engine.playAnimation();
    } else {
      engine.pauseAnimation();
    }
  }, [engine, mode]);

  // Imperative controls via CustomEvents on the container (parent pages can
  // dispatch canvas:play | canvas:pause | canvas:replay | canvas:undo | canvas:clear).
  useEffect(() => {
    const el = containerRef.current;
    if (!el || !engine) return;

    const onPlay = () => engine.playAnimation();
    const onPause = () => engine.pauseAnimation();
    const onReplay = () => engine.replayAnimation();
    const onUndo = () => undo();
    const onClear = () => clear();

    el.addEventListener("canvas:play", onPlay);
    el.addEventListener("canvas:pause", onPause);
    el.addEventListener("canvas:replay", onReplay);
    el.addEventListener("canvas:undo", onUndo);
    el.addEventListener("canvas:clear", onClear);

    return () => {
      el.removeEventListener("canvas:play", onPlay);
      el.removeEventListener("canvas:pause", onPause);
      el.removeEventListener("canvas:replay", onReplay);
      el.removeEventListener("canvas:undo", onUndo);
      el.removeEventListener("canvas:clear", onClear);
    };
  }, [engine, containerRef, undo, clear]);

  // Expose undo/clear for parent toolbars without prop drilling through events.
  useEffect(() => {
    const el = containerRef.current;
    if (!el) return;
    // Stash handlers for parent access via ref-like dataset flag.
    el.dataset.ready = "true";
  }, [containerRef]);

  return (
    <div
      ref={containerRef}
      className={`relative w-full aspect-square max-w-[500px] mx-auto ${className}`}
      data-mode={mode}
      data-disabled={disabled || undefined}
    >
      {/*
        touch-action: none applies ONLY to the canvas element so page
        scrolling outside the drawing surface still works (PRD 16.4).
      */}
      <canvas
        ref={canvasRef}
        className="block w-full h-full rounded-lg shadow-sm touch-none"
        style={{
          cursor: disabled ? "not-allowed" : "crosshair",
          opacity: disabled ? 0.6 : 1,
        }}
        aria-label={
          strokeData
            ? `Writing canvas for character ${strokeData.characterId}, ${strokeData.strokeCount} stroke${strokeData.strokeCount === 1 ? "" : "s"}`
            : "Character writing canvas"
        }
        role="img"
        aria-describedby="canvas-description"
      />
      <p id="canvas-description" className="sr-only">
        Interactive canvas for practicing character writing. Draw strokes with
        mouse, touch, or stylus input. Reference stroke order may be shown
        depending on the selected practice mode. Use the controls below the
        canvas to undo, clear, replay the stroke animation or submit your
        attempt.
      </p>

      {/* Mode indicator badge */}
      <div className="absolute top-2 left-2 px-2 py-1 text-xs font-medium rounded bg-background/80 backdrop-blur-sm border border-border">
        {mode === "ANIMATION" && "Animation"}
        {mode === "TRACE" && "Trace"}
        {mode === "FREEHAND" && "Freehand"}
      </div>

      {/* Completed stroke count */}
      {completedCount > 0 && (
        <div className="absolute top-2 right-2 px-2 py-1 text-xs font-medium rounded bg-background/80 backdrop-blur-sm border border-border">
          {completedCount} stroke{completedCount !== 1 ? "s" : ""}
        </div>
      )}
    </div>
  );
}

export default WritingCanvas;
