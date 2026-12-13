/**
 * Coordinate normalization utilities.
 * PRD section 16.5.
 */

import type { NormalizedPoint, PointerSample } from "../types";

/**
 * Normalize client coordinates to the 0..1 space relative to a DOMRect.
 * Rejects invalid zero-size rectangles.
 * Returns null if rect is invalid (zero width or height).
 */
export function normalizePoint(
  clientX: number,
  clientY: number,
  rect: DOMRect,
): NormalizedPoint | null {
  if (rect.width <= 0 || rect.height <= 0) {
    return null;
  }

  return {
    x: Math.min(1, Math.max(0, (clientX - rect.left) / rect.width)),
    y: Math.min(1, Math.max(0, (clientY - rect.top) / rect.height)),
  };
}

/**
 * Convert a normalized point to canvas pixel coordinates.
 */
export function denormalizePoint(
  point: NormalizedPoint,
  width: number,
  height: number,
): { x: number; y: number } {
  return {
    x: point.x * width,
    y: point.y * height,
  };
}

/**
 * Create a pointer sample from an event and normalized point.
 */
export function createPointerSample(
  clientX: number,
  clientY: number,
  rect: DOMRect,
  pressure?: number,
): PointerSample | null {
  const point = normalizePoint(clientX, clientY, rect);
  if (!point) {
    return null;
  }

  return {
    x: point.x,
    y: point.y,
    timestamp: Date.now(),
    ...(pressure !== undefined && pressure > 0 && { pressure }),
  };
}

/**
 * Convert a normalized point from source coordinate system to 0..1 space.
 * Source coordinate system is declared in CharacterStrokeData.coordinateSystem.
 */
export function fromSourceCoordinates(
  point: { x: number; y: number },
  sourceWidth: number,
  sourceHeight: number,
): NormalizedPoint {
  if (sourceWidth <= 0 || sourceHeight <= 0) {
    return { x: 0, y: 0 };
  }

  return {
    x: Math.min(1, Math.max(0, point.x / sourceWidth)),
    y: Math.min(1, Math.max(0, point.y / sourceHeight)),
  };
}
