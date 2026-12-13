/**
 * Coordinate normalization (PRD section 21.3 step E).
 * Maps source-space points into the normalized 0..1 space used by the evaluator.
 */

import type { NormalizedPoint } from '@kanjihanzi/shared';

/** Raw point in source coordinate space. */
export interface RawPoint {
  x: number;
  y: number;
}

/** Declared source coordinate system dimensions. */
export interface CoordinateSystem {
  width: number;
  height: number;
}

/**
 * Normalize a list of raw points into the 0..1 space.
 * When width or height is zero the corresponding axis is clamped to 0
 * to avoid division by zero and out-of-range coordinates.
 */
export function normalizeCoordinates(
  points: readonly RawPoint[],
  coordinateSystem: CoordinateSystem,
): NormalizedPoint[] {
  const width = coordinateSystem.width;
  const height = coordinateSystem.height;
  const useX = Number.isFinite(width) && width > 0;
  const useY = Number.isFinite(height) && height > 0;

  return points.map((p) => ({
    x: useX ? p.x / width : 0,
    y: useY ? p.y / height : 0,
  }));
}

/** Normalize a single point. */
export function normalizePoint(
  point: RawPoint,
  coordinateSystem: CoordinateSystem,
): NormalizedPoint {
  const [normalized] = normalizeCoordinates([point], coordinateSystem);
  return normalized ?? { x: 0, y: 0 };
}
