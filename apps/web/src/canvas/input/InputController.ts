/**
 * Pointer input controller (PRD sections 16.4-16.6).
 *
 * Captures Pointer Events on an element, normalizes samples to the 0..1
 * space, and commits completed strokes. High-frequency pointer data stays
 * inside this controller (refs), never in React state.
 */

import type { UserStroke } from "@kanjihanzi/shared";
import {
  distance,
  generateStrokeId,
  normalizePoint,
  pathLength,
  type InputControllerOptions,
} from "./types";

/** Default minimum points for a valid stroke. */
const DEFAULT_MIN_POINTS = 3;
/** Default minimum path length (normalized) for a valid stroke. */
const DEFAULT_MIN_DISTANCE = 0.01;

/**
 * Manages pointer capture and stroke collection for a drawing surface.
 *
 * Construction binds immediately: pass the canvas/container element and
 * optional callbacks. Call `destroy()` on unmount.
 */
export class InputController {
  private readonly element: HTMLElement;
  private readonly options: Required<
    Pick<InputControllerOptions, "minPoints" | "minDistance">
  > &
    InputControllerOptions;

  private activePointerId: number | null = null;
  private activeStroke: UserStroke | null = null;
  private completedStrokes: UserStroke[] = [];

  private readonly handlePointerDown = (event: PointerEvent): void => {
    if (this.activePointerId !== null) return;
    if (event.pointerType === "mouse" && event.button !== 0) return;

    event.preventDefault();

    const rect = this.element.getBoundingClientRect();
    const point = normalizePoint(event.clientX, event.clientY, rect);
    if (!point) return;

    this.activePointerId = event.pointerId;
    const now = Date.now();
    this.activeStroke = {
      id: generateStrokeId(),
      points: [
        {
          x: point.x,
          y: point.y,
          timestamp: now,
          ...(event.pressure > 0 ? { pressure: event.pressure } : {}),
        },
      ],
      startedAt: now,
      endedAt: now,
    };

    try {
      this.element.setPointerCapture(event.pointerId);
    } catch {
      // Some environments may reject capture; drawing still works.
    }

    this.options.onStrokeStart?.(this.activeStroke);
  };

  private readonly handlePointerMove = (event: PointerEvent): void => {
    if (this.activePointerId !== event.pointerId || !this.activeStroke) return;

    event.preventDefault();

    const rect = this.element.getBoundingClientRect();
    const point = normalizePoint(event.clientX, event.clientY, rect);
    if (!point) return;

    const now = Date.now();
    this.activeStroke.points.push({
      x: point.x,
      y: point.y,
      timestamp: now,
      ...(event.pressure > 0 ? { pressure: event.pressure } : {}),
    });
    this.activeStroke.endedAt = now;

    this.options.onStrokeMove?.(this.activeStroke);
  };

  private readonly handlePointerUp = (event: PointerEvent): void => {
    if (this.activePointerId !== event.pointerId || !this.activeStroke) return;

    event.preventDefault();

    const stroke = this.activeStroke;
    this.releaseCapture(event.pointerId);
    this.activePointerId = null;
    this.activeStroke = null;

    const pointCount = stroke.points.length;
    const length = pathLength(
      stroke.points.map((p) => ({ x: p.x, y: p.y })),
    );

    if (
      pointCount >= this.options.minPoints &&
      length >= this.options.minDistance
    ) {
      this.completedStrokes.push(stroke);
      this.options.onStrokeEnd?.(stroke);
      this.options.onStrokesChange?.([...this.completedStrokes]);
    } else {
      this.options.onStrokeCancel?.(stroke);
    }
  };

  private readonly handlePointerCancel = (event: PointerEvent): void => {
    if (this.activePointerId !== event.pointerId || !this.activeStroke) return;

    const stroke = this.activeStroke;
    this.releaseCapture(event.pointerId);
    this.activePointerId = null;
    this.activeStroke = null;
    this.options.onStrokeCancel?.(stroke);
  };

  private readonly handleLostCapture = (event: PointerEvent): void => {
    // Treat lost capture as a cancel so the stroke is not left half-open.
    if (this.activePointerId !== event.pointerId) return;
    const stroke = this.activeStroke;
    this.activePointerId = null;
    this.activeStroke = null;
    if (stroke) {
      this.options.onStrokeCancel?.(stroke);
    }
  };

  constructor(element: HTMLElement, options: InputControllerOptions = {}) {
    this.element = element;
    this.options = {
      minPoints: options.minPoints ?? DEFAULT_MIN_POINTS,
      minDistance: options.minDistance ?? DEFAULT_MIN_DISTANCE,
      ...options,
    };

    element.addEventListener("pointerdown", this.handlePointerDown);
    element.addEventListener("pointermove", this.handlePointerMove);
    element.addEventListener("pointerup", this.handlePointerUp);
    element.addEventListener("pointercancel", this.handlePointerCancel);
    element.addEventListener("lostpointercapture", this.handleLostCapture);
  }

  /** Whether a stroke is currently being drawn. */
  isActive(): boolean {
    return this.activePointerId !== null;
  }

  /** The in-progress stroke, or null when idle. */
  getActiveStroke(): UserStroke | null {
    return this.activeStroke;
  }

  /** Immutable snapshot of committed strokes. */
  getCompletedStrokes(): UserStroke[] {
    return [...this.completedStrokes];
  }

  /** Remove the last completed stroke. Returns true if one was removed. */
  undo(): boolean {
    if (this.completedStrokes.length === 0) return false;
    this.completedStrokes.pop();
    this.options.onStrokesChange?.([...this.completedStrokes]);
    return true;
  }

  /** Discard all completed strokes. Returns true if any were removed. */
  clear(): boolean {
    if (this.completedStrokes.length === 0) return false;
    this.completedStrokes = [];
    this.options.onStrokesChange?.([]);
    return true;
  }

  /** Cancel any in-flight stroke without committing it. */
  cancelActiveStroke(): void {
    if (this.activePointerId === null || !this.activeStroke) return;
    const stroke = this.activeStroke;
    this.releaseCapture(this.activePointerId);
    this.activePointerId = null;
    this.activeStroke = null;
    this.options.onStrokeCancel?.(stroke);
  }

  /** Detach all listeners and release capture. Safe to call twice. */
  destroy(): void {
    this.cancelActiveStroke();
    this.element.removeEventListener("pointerdown", this.handlePointerDown);
    this.element.removeEventListener("pointermove", this.handlePointerMove);
    this.element.removeEventListener("pointerup", this.handlePointerUp);
    this.element.removeEventListener("pointercancel", this.handlePointerCancel);
    this.element.removeEventListener("lostpointercapture", this.handleLostCapture);
  }

  private releaseCapture(pointerId: number): void {
    try {
      if (this.element.hasPointerCapture(pointerId)) {
        this.element.releasePointerCapture(pointerId);
      }
    } catch {
      // Ignore: pointer may already be released by the browser.
    }
  }
}

// Re-export distance helper for callers that need geometric checks.
export { distance };
