/**
 * Path metrics: Euclidean distance, arc length and bounding box
 * (PRD sections 17.5-17.6 evaluation pipeline helpers).
 */

import type { BoundingBox, NormalizedPoint } from "./types";

/**
 * Euclidean distance between two points.
 *
 * Pure: does not mutate its inputs and has no side effects.
 */
export function distance(a: NormalizedPoint, b: NormalizedPoint): number {
  return Math.hypot(b.x - a.x, b.y - a.y);
}

/**
 * Total arc length of a polyline: the sum of consecutive segment lengths.
 * Returns 0 for empty or single-point inputs.
 */
export function pathLength(points: readonly NormalizedPoint[]): number {
  let total = 0;
  for (let i = 1; i < points.length; i++) {
    total += distance(points[i - 1], points[i]);
  }
  return total;
}

/**
 * Axis-aligned bounding box of a point set.
 * Returns null for an empty input; a single point yields a zero-size box.
 */
export function boundingBox(
  points: readonly NormalizedPoint[],
): BoundingBox | null {
  if (points.length === 0) return null;

  let minX = Number.POSITIVE_INFINITY;
  let minY = Number.POSITIVE_INFINITY;
  let maxX = Number.NEGATIVE_INFINITY;
  let maxY = Number.NEGATIVE_INFINITY;

  for (const point of points) {
    if (point.x < minX) minX = point.x;
    if (point.y < minY) minY = point.y;
    if (point.x > maxX) maxX = point.x;
    if (point.y > maxY) maxY = point.y;
  }

  return {
    minX,
    minY,
    maxX,
    maxY,
    width: maxX - minX,
    height: maxY - minY,
  };
}
