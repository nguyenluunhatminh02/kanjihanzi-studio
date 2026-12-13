/**
 * Trajectory similarity — combines DTW and discrete Frechet into a single
 * 0..1 similarity score used by the ScoreCalculator (PRD section 17.7/17.9).
 *
 * The similarity score is computed as:
 *   similarity = 1 - blendedDistance
 *
 * where blendedDistance is a weighted mix of the normalized DTW cost and the
 * normalized Frechet distance. Both sub-metrics are clamped to [0, 1].
 *
 * Pure function, no external dependencies.
 */

import type { NormalizedPoint } from "@kanjihanzi/shared";
import { dtw, euclideanDistance, type PointDistanceFn } from "./dtw";
import { discreteFrechet } from "./frechet";

/** Configuration for trajectory similarity. */
export interface TrajectorySimilarityOptions {
  /** Weight of DTW in the blend (0..1). Default 0.5. */
  dtwWeight?: number;
  /** Weight of Frechet in the blend (0..1). Default 0.5. */
  frechetWeight?: number;
  /** Per-step distance function. Defaults to Euclidean. */
  distanceFn?: PointDistanceFn;
}

/** Result of a trajectory similarity computation. */
export interface TrajectorySimilarityResult {
  /** Final similarity score in [0, 1]. 1 = identical trajectories. */
  similarity: number;
  /** Normalized DTW cost in [0, 1]. */
  normalizedDtw: number;
  /** Normalized Frechet distance in [0, 1]. */
  normalizedFrechet: number;
  /** Blended distance in [0, 1] (1 - similarity). */
  blendedDistance: number;
}

/**
 * Compute the trajectory similarity between two point sequences.
 *
 * Both sequences should already be resampled to approximately equal arc-length
 * intervals (PRD section 17.6). If either sequence is empty, similarity is 0.
 */
export function trajectorySimilarity(
  seq1: readonly NormalizedPoint[],
  seq2: readonly NormalizedPoint[],
  options: TrajectorySimilarityOptions = {},
): TrajectorySimilarityResult {
  const {
    dtwWeight = 0.5,
    frechetWeight = 0.5,
    distanceFn = euclideanDistance,
  } = options;

  if (seq1.length === 0 || seq2.length === 0) {
    return {
      similarity: 0,
      normalizedDtw: 1,
      normalizedFrechet: 1,
      blendedDistance: 1,
    };
  }

  const dtwResult = dtw(seq1, seq2, distanceFn);
  const frechetResult = discreteFrechet(seq1, seq2, distanceFn);

  const normalizedDtw = clamp01(dtwResult.normalizedCost);
  const normalizedFrechet = clamp01(frechetResult.normalizedDistance);

  // Normalize the weights so they sum to 1 even if the caller passes uneven values.
  const totalWeight = dtwWeight + frechetWeight;
  const w1 = totalWeight > 0 ? dtwWeight / totalWeight : 0.5;
  const w2 = totalWeight > 0 ? frechetWeight / totalWeight : 0.5;

  const blendedDistance = clamp01(w1 * normalizedDtw + w2 * normalizedFrechet);
  const similarity = clamp01(1 - blendedDistance);

  return {
    similarity,
    normalizedDtw,
    normalizedFrechet,
    blendedDistance,
  };
}

function clamp01(value: number): number {
  if (value < 0) return 0;
  if (value > 1) return 1;
  return value;
}