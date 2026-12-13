/**
 * Stroke cleaning: remove redundant consecutive samples while preserving
 * meaningful corners and bends (PRD section 17.5, step 3 of the pipeline).
 *
 * Pure functions only — no mutation of the input array or its points.
 */

import { distance } from "./metrics";
import type { CleanStrokeOptions, NormalizedPoint } from "./types";

/** Default minimum gap between retained points, in normalized units. */
export const DEFAULT_CLEAN_MIN_DISTANCE = 0.005;
/** Default turn angle (degrees) above which a vertex counts as a corner. */
export const DEFAULT_CORNER_ANGLE_DEG = 30;

/**
 * Turn angle at vertex b, in degrees, between the incoming direction
 * (a -> b) and the outgoing direction (b -> c).
 *
 * Returns 0 for degenerate (zero-length) legs, which are treated as
 * non-corners and handled by the distance rule instead.
 */
function turnAngleDeg(
  a: NormalizedPoint,
  b: NormalizedPoint,
  c: NormalizedPoint,
): number {
  const v1x = b.x - a.x;
  const v1y = b.y - a.y;
  const v2x = c.x - b.x;
  const v2y = c.y - b.y;
  const len1 = Math.hypot(v1x, v1y);
  const len2 = Math.hypot(v2x, v2y);
  if (len1 === 0 || len2 === 0) return 0;

  const cos = (v1x * v2x + v1y * v2y) / (len1 * len2);
  const clamped = Math.min(1, Math.max(-1, cos));
  return (Math.acos(clamped) * 180) / Math.PI;
}

/**
 * Remove redundant consecutive points whose separation is below
 * `minDistance`, while always preserving:
 *
 * - the first and last point of the stroke (evaluation compares endpoints),
 * - vertices whose turn angle reaches `cornerAngleDeg` (corners/bends),
 *   even when they sit closer than `minDistance` to the previously kept point.
 *
 * A straight run of dense samples therefore collapses to points spaced
 * roughly `minDistance` apart, and an L-shaped stroke keeps its vertex.
 *
 * Returns a new array; the input is never mutated.
 */
export function cleanStroke(
  points: readonly NormalizedPoint[],
  options: CleanStrokeOptions = {},
): NormalizedPoint[] {
  const minDistance = options.minDistance ?? DEFAULT_CLEAN_MIN_DISTANCE;
  const cornerAngleDeg = options.cornerAngleDeg ?? DEFAULT_CORNER_ANGLE_DEG;

  // Fewer than three points cannot be simplified.
  if (points.length <= 2) {
    return points.map((p) => ({ ...p }));
  }

  const kept: NormalizedPoint[] = [{ ...points[0] }];

  for (let i = 1; i < points.length - 1; i++) {
    const prev = kept[kept.length - 1];
    const curr = points[i];
    const next = points[i + 1];
    const gap = distance(prev, curr);
    const isCorner = turnAngleDeg(prev, curr, next) >= cornerAngleDeg;
    if (gap >= minDistance || isCorner) {
      kept.push({ ...curr });
    }
  }

  // Preserve the endpoint even when it sits inside the distance threshold;
  // evaluation scores start/end positions against it.
  const last = points[points.length - 1];
  const prevKept = kept[kept.length - 1];
  if (distance(prevKept, last) > 0) {
    kept.push({ ...last });
  }

  return kept;
}
