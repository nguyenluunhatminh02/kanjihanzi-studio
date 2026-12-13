/**
 * Discrete Frechet distance — pure-function implementation.
 *
 * The discrete Frechet distance measures the minimum leash length required
 * to connect a point traversing seq1 to a point traversing seq2, where both
 * traversals must visit every point in order but may pause. It is the
 * discrete analogue of the continuous Frechet distance (PRD section 17.7).
 *
 * No external dependencies. O(n*m) time and space.
 *
 * Reference: T. Eiter and M. Mannila, "Computing Discrete Frechet Distance,"
 * Technical Report, 1994.
 */

import type { NormalizedPoint } from "@kanjihanzi/shared";
import { euclideanDistance, type PointDistanceFn } from "./dtw";

/** Result of a discrete Frechet computation. */
export interface FrechetResult {
  /** The discrete Frechet coupling distance (max step distance along the
   *  optimal coupling). */
  distance: number;
  /** Normalized distance in [0, 1] (distance / sqrt(2)). */
  normalizedDistance: number;
  /** Length of the optimal coupling path. */
  pathLength: number;
}

/**
 * Compute the discrete Frechet distance between two point sequences.
 *
 * @param seq1 - First trajectory.
 * @param seq2 - Second trajectory.
 * @param distanceFn - Per-step distance. Defaults to Euclidean.
 * @returns FrechetResult with coupling distance and normalized distance.
 */
export function discreteFrechet(
  seq1: readonly NormalizedPoint[],
  seq2: readonly NormalizedPoint[],
  distanceFn: PointDistanceFn = euclideanDistance,
): FrechetResult {
  const n = seq1.length;
  const m = seq2.length;

  if (n === 0 || m === 0) {
    return {
      distance: 0,
      normalizedDistance: 0,
      pathLength: 0,
    };
  }

  // dp[i][j] = discrete Frechet distance for prefixes seq1[0..i], seq2[0..j].
  const dp: number[][] = new Array(n);
  for (let i = 0; i < n; i++) {
    dp[i] = new Array(m).fill(-1);
  }

  // Recursive memoized computation.
  const compute = (i: number, j: number): number => {
    if (dp[i][j]! > -1) return dp[i][j]!;

    const d = distanceFn(seq1[i]!, seq2[j]!);

    if (i === 0 && j === 0) {
      dp[i][j] = d;
    } else if (i > 0 && j === 0) {
      dp[i][j] = Math.max(compute(i - 1, 0), d);
    } else if (i === 0 && j > 0) {
      dp[i][j] = Math.max(compute(0, j - 1), d);
    } else {
      const prev = Math.min(
        compute(i - 1, j),
        compute(i - 1, j - 1),
        compute(i, j - 1),
      );
      dp[i][j] = Math.max(prev, d);
    }

    return dp[i][j]!;
  };

  const distance = compute(n - 1, m - 1);

  // Recover the coupling path length via a greedy traceback.
  let i = n - 1;
  let j = m - 1;
  let pathLength = 1;
  while (i > 0 || j > 0) {
    if (i === 0) {
      j--;
    } else if (j === 0) {
      i--;
    } else {
      const diag = dp[i - 1][j - 1]!;
      const up = dp[i - 1][j]!;
      const left = dp[i][j - 1]!;
      if (diag <= up && diag <= left) {
        i--;
        j--;
      } else if (up <= left) {
        i--;
      } else {
        j--;
      }
    }
    pathLength++;
  }

  // Normalize: max possible distance in [0,1] space is sqrt(2).
  const normalizedDistance = Math.min(1, distance / Math.SQRT2);

  return {
    distance,
    normalizedDistance,
    pathLength,
  };
}

/**
 * Convenience: return only the Frechet coupling distance.
 */
export function discreteFrechetDistance(
  seq1: readonly NormalizedPoint[],
  seq2: readonly NormalizedPoint[],
  distanceFn: PointDistanceFn = euclideanDistance,
): number {
  return discreteFrechet(seq1, seq2, distanceFn).distance;
}