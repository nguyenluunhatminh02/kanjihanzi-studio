/**
 * Dynamic Time Warping (DTW) — pure-function implementation.
 *
 * Computes the optimal alignment cost between two point sequences, allowing
 * for local stretching/compression along the time axis. Used for trajectory
 * similarity (PRD section 17.7).
 *
 * No external dependencies. O(n*m) time and space via the classic DP table.
 * For the 32-64 point sequences used in this project, this is well within
 * browser budget.
 *
 * Reference: H. Sakoe and S. Chiba, "Dynamic programming algorithm
 * optimization for spoken word recognition," IEEE Trans. ASSP, 1978.
 */

import type { NormalizedPoint } from '../../domain/stroke';

/** Distance function between two normalized points. Defaults to Euclidean. */
export type PointDistanceFn = (a: NormalizedPoint, b: NormalizedPoint) => number;

/** Euclidean distance between two normalized points. */
export function euclideanDistance(a: NormalizedPoint, b: NormalizedPoint): number {
  const dx = a.x - b.x;
  const dy = a.y - b.y;
  return Math.sqrt(dx * dx + dy * dy);
}

/** Result of a DTW computation. */
export interface DtwResult {
  /** Total accumulated alignment cost (sum of per-step distances). */
  totalCost: number;
  /** Average cost per aligned step (totalCost / pathLength). */
  averageCost: number;
  /** Length of the optimal warping path. */
  pathLength: number;
  /** Normalized cost in [0, 1] when maxStepDistance is provided. */
  normalizedCost: number;
}

/**
 * Compute the DTW distance between two point sequences.
 *
 * @param seq1 - First trajectory (typically the user stroke).
 * @param seq2 - Second trajectory (typically the reference centerline).
 * @param distanceFn - Per-step distance. Defaults to Euclidean.
 * @returns DtwResult with total, average and normalized costs.
 *
 * Empty sequences return zero cost with path length 0.
 */
export function dtw(
  seq1: readonly NormalizedPoint[],
  seq2: readonly NormalizedPoint[],
  distanceFn: PointDistanceFn = euclideanDistance,
): DtwResult {
  const n = seq1.length;
  const m = seq2.length;

  if (n === 0 || m === 0) {
    return {
      totalCost: 0,
      averageCost: 0,
      pathLength: 0,
      normalizedCost: 0,
    };
  }

  // DP table: cost[i][j] = minimum alignment cost for seq1[0..i] and seq2[0..j].
  // Initialize with Infinity except cost[0][0].
  const cost: number[][] = new Array(n);
  for (let i = 0; i < n; i++) {
    cost[i] = new Array(m).fill(Number.POSITIVE_INFINITY);
  }
  cost[0]![0] = distanceFn(seq1[0]!, seq2[0]!);

  // First column: can only come from above.
  for (let i = 1; i < n; i++) {
    cost[i]![0] = cost[i - 1]![0]! + distanceFn(seq1[i]!, seq2[0]!);
  }
  // First row: can only come from the left.
  for (let j = 1; j < m; j++) {
    cost[0]![j] = cost[0]![j - 1]! + distanceFn(seq1[0]!, seq2[j]!);
  }

  // Fill the rest.
  for (let i = 1; i < n; i++) {
    const si = seq1[i]!;
    const row = cost[i]!;
    const prevRow = cost[i - 1]!;
    for (let j = 1; j < m; j++) {
      const d = distanceFn(si, seq2[j]!);
      const insertion = row[j - 1]!;
      const deletion = prevRow[j]!;
      const match = prevRow[j - 1]!;
      let best = match;
      if (insertion < best) best = insertion;
      if (deletion < best) best = deletion;
      row[j] = best + d;
    }
  }

  const totalCost = cost[n - 1]![m - 1]!;

  // Trace back to find the warping path length.
  let i = n - 1;
  let j = m - 1;
  let pathLength = 1;
  while (i > 0 || j > 0) {
    if (i === 0) {
      j--;
    } else if (j === 0) {
      i--;
    } else {
      const diag = cost[i - 1]![j - 1]!;
      const left = cost[i]![j - 1]!;
      const up = cost[i - 1]![j]!;
      if (diag <= left && diag <= up) {
        i--;
        j--;
      } else if (left <= up) {
        j--;
      } else {
        i--;
      }
    }
    pathLength++;
  }

  const averageCost = pathLength > 0 ? totalCost / pathLength : 0;

  // Normalized cost: average step distance relative to the maximum possible
  // step distance in the normalized [0,1] space (diagonal of unit square = sqrt(2)).
  // Clamped to [0, 1].
  const maxStepDistance = Math.SQRT2;
  const normalizedCost = Math.min(1, averageCost / maxStepDistance);

  return {
    totalCost,
    averageCost,
    pathLength,
    normalizedCost,
  };
}

/**
 * Convenience: return only the total DTW cost (legacy-compatible signature).
 */
export function dtwDistance(
  seq1: readonly NormalizedPoint[],
  seq2: readonly NormalizedPoint[],
  distanceFn: PointDistanceFn = euclideanDistance,
): number {
  return dtw(seq1, seq2, distanceFn).totalCost;
}
