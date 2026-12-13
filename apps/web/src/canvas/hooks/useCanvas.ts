"use client";

/**
 * React hooks for canvas engine lifecycle.
 * PRD sections 16.2-16.4: engine attach, ResizeObserver, DPR, input wiring.
 */

import React, { useCallback, useEffect, useRef } from "react";
import { CanvasEngine } from "../engine/CanvasEngine";
import { InputController } from "../input/InputController";
import type { InputControllerOptions } from "../input/types";
import type { UserStroke } from "../types";

/** Hook result for canvas setup. */
export interface UseCanvasResult {
  /** Ref to attach to the canvas element. */
  canvasRef: React.RefObject<HTMLCanvasElement | null>;
  /** Ref to attach to the container element (for ResizeObserver). */
  containerRef: React.RefObject<HTMLDivElement | null>;
  /** The canvas engine instance (null until mounted). */
  engine: CanvasEngine | null;
  /** The input controller instance (null until mounted). */
  input: InputController | null;
}

/** Options for useCanvas hook. */
export interface UseCanvasOptions {
  /** Callbacks and thresholds forwarded to InputController. */
  inputOptions?: InputControllerOptions;
  /** Whether input and rendering are enabled. */
  enabled?: boolean;
  /** Notified whenever completed strokes change (commit, undo, clear). */
  onStrokesChange?: (strokes: UserStroke[]) => void;
}

/**
 * Manages canvas engine and input controller lifecycle.
 * Handles ResizeObserver, DPR scaling, and cleanup.
 *
 * High-frequency pointer samples never enter React state: InputController
 * owns them and only completed strokes are reported via onStrokesChange.
 */
export function useCanvas(options: UseCanvasOptions): UseCanvasResult {
  const { inputOptions, enabled = true, onStrokesChange } = options;

  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const containerRef = useRef<HTMLDivElement | null>(null);
  const engineRef = useRef<CanvasEngine | null>(null);
  const inputRef = useRef<InputController | null>(null);
  const [engineVersion, setEngineVersion] = React.useState(0);

  // Keep latest callbacks/options in refs so the effect does not re-bind.
  const inputOptionsRef = useRef(inputOptions);
  inputOptionsRef.current = inputOptions;
  const onStrokesChangeRef = useRef(onStrokesChange);
  onStrokesChangeRef.current = onStrokesChange;

  // Initialize engine and input
  useEffect(() => {
    if (!enabled) {
      return;
    }

    const canvas = canvasRef.current;
    const container = containerRef.current;
    if (!canvas || !container) {
      return;
    }

    // Create engine and attach to canvas (starts rAF loop)
    const engine = new CanvasEngine();
    engine.attach(canvas);
    engineRef.current = engine;

    // Bridge completed strokes: InputController -> engine + React callback
    const input = new InputController(canvas, {
      ...inputOptionsRef.current,
      onStrokeEnd: (stroke) => {
        inputOptionsRef.current?.onStrokeEnd?.(stroke);
        engine.setCompletedStrokes(input.getCompletedStrokes());
        onStrokesChangeRef.current?.(input.getCompletedStrokes());
      },
      onStrokesChange: (strokes) => {
        inputOptionsRef.current?.onStrokesChange?.(strokes);
        engine.setCompletedStrokes(strokes);
        onStrokesChangeRef.current?.(strokes);
      },
      onStrokeMove: (stroke) => {
        inputOptionsRef.current?.onStrokeMove?.(stroke);
        // Active stroke stays in engine refs — no React re-render.
        engine.setActiveStroke(stroke);
        engine.setDrawing(true);
      },
      onStrokeStart: (stroke) => {
        inputOptionsRef.current?.onStrokeStart?.(stroke);
        engine.setActiveStroke(stroke);
        engine.setDrawing(true);
      },
      onStrokeCancel: (stroke) => {
        inputOptionsRef.current?.onStrokeCancel?.(stroke);
        engine.setActiveStroke(null);
        engine.setDrawing(false);
      },
    });
    inputRef.current = input;

    // Clear active stroke when drawing ends cleanly
    const clearActive = () => {
      engine.setActiveStroke(null);
      engine.setDrawing(false);
    };
    canvas.addEventListener("pointerup", clearActive);
    canvas.addEventListener("pointercancel", clearActive);

    // ResizeObserver for dimension changes + DPR
    const observer = new ResizeObserver((entries) => {
      for (const entry of entries) {
        const { width, height } = entry.contentRect;
        const dpr = window.devicePixelRatio || 1;
        engine.resize(width, height, dpr);
      }
    });
    observer.observe(container);

    // Initial resize
    const rect = container.getBoundingClientRect();
    const dpr = window.devicePixelRatio || 1;
    engine.resize(Math.max(1, rect.width), Math.max(1, rect.height), dpr);

    setEngineVersion((v) => v + 1);

    return () => {
      canvas.removeEventListener("pointerup", clearActive);
      canvas.removeEventListener("pointercancel", clearActive);
      observer.disconnect();
      input.destroy();
      engine.detach();
      engineRef.current = null;
      inputRef.current = null;
    };
    // inputOptions identity is intentionally ignored; latest values live in refs.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [enabled]);

  return {
    canvasRef,
    containerRef,
    engine: engineRef.current,
    input: inputRef.current,
  };
}

/**
 * Undo/clear helpers bound to the input controller (source of truth
 * for completed strokes) with engine kept in sync.
 */
export function useStrokeOperations(
  input: InputController | null,
  engine: CanvasEngine | null,
  onStrokesChange?: (strokes: UserStroke[]) => void,
) {
  const undo = useCallback(() => {
    if (!input) return false;
    const result = input.undo();
    if (result) {
      const strokes = input.getCompletedStrokes();
      engine?.setCompletedStrokes(strokes);
      onStrokesChange?.(strokes);
    }
    return result;
  }, [input, engine, onStrokesChange]);

  const clear = useCallback(() => {
    if (!input) return;
    const had = input.clear();
    const strokes = input.getCompletedStrokes();
    engine?.setCompletedStrokes(strokes);
    if (had) {
      onStrokesChange?.(strokes);
    }
  }, [input, engine, onStrokesChange]);

  return { undo, clear };
}
