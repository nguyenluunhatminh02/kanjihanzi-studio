/**
 * Path length and length-ratio metrics (PRD section 17.7).
 *
 * Length ratio = user path length / reference path length. The companion
 * length similarity score is symmetric: 1 when the ratio is exactly 1,
 * decaying on both sides (shorter or longer than the reference).
 *
 * Pure functions. No external dependencies.
 */

import type { NormalizedPoint } from '../../domain/stroke';

/** Result of a length comparison. */
export interface LengthComparison {
  /** Absolute length of the user trajectory. */
  userLength: number;
  /** Absolute length of the reference trajectory. */
  referenceLength: number;
  /** userLength / referenceLength. NaN-free: 1 when both are zero-length. */
  lengthRatio: number;
  /** Symmetric similarity in [0, 1]: min(ratio, 1/ratio), 1 when equal. */
  lengthSimilarity: number;
}

/** Euclidean length of a polyline through the given points. */
export function pathLength(points: readonly NormalizedPoint[]): number {
  if (points.length < 2) {
    return 0;
  }

  let length = 0;
  for (let i = 1; i < points.length; i++) {
    const prev = points[i - 1]!;
    const curr = points[i]!;
    const dx = curr.x - prev.x;
    const dy = curr.y - prev.y;
    length += Math.sqrt(dx * dx + dy * dy);
  }

  return length;
}

/**
 * Compare the path length of a user trajectory against a reference trajectory.
 *
 * Edge cases:
 * - Both lengths near zero: ratio 1, similarity 1 (two empty strokes match).
 * - Only the reference is empty: ratio 0, similarity 0.
 */
export function compareLength(
  userPoints: readonly NormalizedPoint[],
  referencePoints: readonly NormalizedPoint[],
): LengthComparison {
  const userLength = pathLength(userPoints);
  const referenceLength = pathLength(referencePoints);

  const userEmpty = userLength < 1e-9;
  const refEmpty = referenceLength < 1e-9;

  let lengthRatio: number;
  if (refEmpty) {
    lengthRatio = userEmpty ? 1 : 0;
  } else {
    lengthRatio = userLength / referenceLength;
  }

  // Symmetric similarity: 1 at ratio 1, decays toward 0 as ratio -> 0 or -> inf.
  let lengthSimilarity: number;
  if (lengthRatio <= 0) {
    lengthSimilarity = 0;
  } else if (lengthRatio >= 1) {
    lengthSimilarity = 1 / lengthRatio;
  } else {
    lengthSimilarity = lengthRatio;
  }

  return {
    userLength,
    referenceLength,
    lengthRatio,
    lengthSimilarity,
  };
}
