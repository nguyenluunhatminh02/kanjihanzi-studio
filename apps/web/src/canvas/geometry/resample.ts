/**
 * Arc-length resampling of stroke trajectories (PRD section 17.6, step 4
 * of the evaluation pipeline).
 *
 * Reference and user strokes are resampled to the same point count at
 * approximately equal arc-length intervals so downstream geometry
 * comparison (DTW, Fréchet, point-wise distance) is well defined.
 *
 * Pure functions only — no mutation of the input array or its points.
 */

import { distance, pathLength } from "./metrics";
import type { NormalizedPoint, ResampleStrokeOptions } from "./types";

/** Lower bound of the PRD tuning range (points per stroke). */
export const MIN_RESAMPLE_POINT_COUNT = 32;
/** Upper bound of the PRD tuning range (points per stroke). */
export const MAX_RESAMPLE_POINT_COUNT = 64;
/** Default point count: midpoint of the 32–64 tuning range. */
export const DEFAULT_RESAMPLE_POINT_COUNT = 48;

/**
 * Resolve the requested point count: non-finite input falls back to the
 * default; everything else is rounded and clamped to [32, 64].
 */
function resolvePointCount(pointCount: number | undefined): number {
  if (pointCount === undefined || !Number.isFinite(pointCount)) {
    return DEFAULT_RESAMPLE_POINT_COUNT;
  }
  const rounded = Math.round(pointCount);
  return Math.min(
    MAX_RESAMPLE_POINT_COUNT,
    Math.max(MIN_RESAMPLE_POINT_COUNT, rounded),
  );
}

/** N copies of a single point (degenerate zero-length input). */
function repeatPoint(point: NormalizedPoint, count: number): NormalizedPoint[] {
  return Array.from({ length: count }, () => ({ ...point }));
}

/**
 * Resample a polyline to exactly `pointCount` points spaced at equal
 * arc-length intervals along the path.
 *
 * - The first and last output points are the input endpoints (exact).
 * - Degenerate inputs (empty, single point, zero total length) return an
 *   empty array or `count` copies of the sole point respectively, so the
 *   output count contract still holds for non-empty input.
 * - `pointCount` is rounded and clamped to the PRD range [32, 64];
 *   non-finite values fall back to the default of 48.
 *
 * Returns a new array; the input is never mutated.
 */
export function resampleStroke(
  points: readonly NormalizedPoint[],
  options: ResampleStrokeOptions = {},
): NormalizedPoint[] {
  const count = resolvePointCount(options.pointCount);

  if (points.length === 0) return [];
  if (points.length === 1) return repeatPoint(points[0], count);

  const total = pathLength(points);
  if (total === 0) return repeatPoint(points[0], count);

  // Cumulative arc length at each vertex: cum[i] = distance along the
  // path from points[0] to points[i].
  const cum: number[] = new Array(points.length);
  cum[0] = 0;
  for (let i = 1; i < points.length; i++) {
    cum[i] = cum[i - 1] + distance(points[i - 1], points[i]);
  }

  const step = total / (count - 1);
  const result: NormalizedPoint[] = [{ ...points[0] }];

  let segment = 0;
  for (let i = 1; i < count - 1; i++) {
    const target = i * step;
    // Advance to the segment that contains the target arc length.
    while (segment < points.length - 2 && cum[segment + 1] < target) {
      segment++;
    }
    const a = points[segment];
    const b = points[segment + 1];
    const segmentLength = cum[segment + 1] - cum[segment];
    const t = segmentLength > 0 ? (target - cum[segment]) / segmentLength : 0;
    result.push({
      x: a.x + (b.x - a.x) * t,
      y: a.y + (b.y - a.y) * t,
    });
  }

  result.push({ ...points[points.length - 1] });
  return result;
}
