/**
 * Input controller types and configuration (PRD sections 16.4-16.6).
 */

import type { NormalizedPoint, PointerSample, UserStroke } from "@kanjihanzi/shared";

/** Configuration for the InputController. */
export interface InputControllerOptions {
  /** Minimum number of points for a valid stroke (default: 3). */
  minPoints?: number;
  /** Minimum distance in normalized coordinates for a valid stroke (default: 0.01). */
  minDistance?: number;
  /** Callback when a new stroke begins. */
  onStrokeStart?: (stroke: UserStroke) => void;
  /** Callback when points are added to the active stroke. */
  onStrokeMove?: (stroke: UserStroke) => void;
  /** Callback when a stroke is completed. */
  onStrokeEnd?: (stroke: UserStroke) => void;
  /** Callback when a stroke is cancelled. */
  onStrokeCancel?: (stroke: UserStroke) => void;
  /** Callback when strokes are modified (undo/clear). */
  onStrokesChange?: (strokes: UserStroke[]) => void;
}

/** Internal state of the input controller. */
export interface InputControllerState {
  /** Whether a stroke is currently being drawn. */
  isActive: boolean;
  /** The active stroke being collected (if any). */
  activeStroke: UserStroke | null;
  /** Completed strokes. */
  completedStrokes: UserStroke[];
  /** Pointer ID for the active stroke (for setPointerCapture). */
  activePointerId: number | null;
}

/**
 * Normalize a client coordinate to the 0..1 canvas coordinate space (PRD section 16.5).
 * Returns null if the rect is invalid (zero size).
 */
export function normalizePoint(
  clientX: number,
  clientY: number,
  rect: DOMRect,
): NormalizedPoint | null {
  if (rect.width <= 0 || rect.height <= 0) {
    return null;
  }

  const x = (clientX - rect.left) / rect.width;
  const y = (clientY - rect.top) / rect.height;

  // Clamp to [0, 1] range
  return {
    x: Math.min(1, Math.max(0, x)),
    y: Math.min(1, Math.max(0, y)),
  };
}

/**
 * Calculate Euclidean distance between two normalized points.
 */
export function distance(a: NormalizedPoint, b: NormalizedPoint): number {
  const dx = a.x - b.x;
  const dy = a.y - b.y;
  return Math.sqrt(dx * dx + dy * dy);
}

/**
 * Calculate total path length of a series of points.
 */
export function pathLength(points: NormalizedPoint[]): number {
  if (points.length < 2) return 0;

  let length = 0;
  for (let i = 1; i < points.length; i++) {
    const prev = points[i - 1];
    const curr = points[i];
    if (prev && curr) {
      length += distance(prev, curr);
    }
  }
  return length;
}

/**
 * Generate a unique stroke ID.
 */
export function generateStrokeId(): string {
  return `stroke_${Date.now()}_${Math.random().toString(36).substring(2, 9)}`;
}

/**
 * Convert a PointerSample to a NormalizedPoint (discarding timestamp/pressure).
 */
export function sampleToPoint(sample: PointerSample): NormalizedPoint {
  return { x: sample.x, y: sample.y };
}
