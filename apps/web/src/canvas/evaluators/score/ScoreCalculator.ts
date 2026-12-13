/**
 * ScoreCalculator — weighted scoring engine for stroke evaluation (PRD section 17.9).
 *
 * Combines per-metric scores into a single 0..100 score using configurable
 * weights. Handles renormalization when direction metadata is not verified,
 * the stroke-order hard gate, and the configurable pass threshold.
 *
 * Pure function. No external dependencies.
 *
 * Default weight profile (PRD section 17.9):
 *   Trajectory similarity:  35%
 *   Start/end positions:    25%
 *   Direction similarity:   20%
 *   Length similarity:      10%
 *   Path coverage:          10%
 *   Total:                 100%
 */

import type { StrokeErrorCode, StrokeEvaluationMetrics } from "@kanjihanzi/shared";

/** Algorithm version tag written into every saved attempt (PRD section 20.6). */
export const ALGORITHM_VERSION = "stroke-eval-1.0.0";

/** Default pass threshold (PRD section 17.9). Configurable hypothesis. */
export const DEFAULT_PASS_THRESHOLD = 70;

/** Default weight profile (PRD section 17.9). */
export const DEFAULT_WEIGHTS: ScoreWeights = {
  trajectory: 0.35,
  endpoints: 0.25,
  direction: 0.2,
  length: 0.1,
  coverage: 0.1,
};

/** Per-metric weights. Must sum to 1.0 (or close to it; the calculator renormalizes). */
export interface ScoreWeights {
  trajectory: number;
  endpoints: number;
  direction: number;
  length: number;
  coverage: number;
}

/** Per-metric component scores, each in [0, 1]. */
export interface MetricScores {
  /** Trajectory similarity (DTW + Frechet blend). */
  trajectory: number;
  /** Combined start/end position score. */
  endpoints: number;
  /** Direction similarity. */
  direction: number;
  /** Length ratio score. */
  length: number;
  /** Path coverage score. */
  coverage: number;
}

/** Flags that control which components are active. */
export interface ScoreFlags {
  /**
   * When true, the direction component is excluded from scoring and its
   * weight is redistributed proportionally across the remaining components
   * (PRD section 17.9: "exclude that component and renormalize").
   */
  directionExcluded: boolean;
  /**
   * When true, the stroke-order hard gate fails and the overall result is
   * failed regardless of the numeric score (PRD section 17.8).
   */
  strokeOrderFailed: boolean;
}

/** Configuration for the ScoreCalculator. */
export interface ScoreCalculatorOptions {
  /** Weight profile. Defaults to DEFAULT_WEIGHTS. */
  weights?: ScoreWeights;
  /** Pass threshold (0..100). Defaults to DEFAULT_PASS_THRESHOLD. */
  passThreshold?: number;
}

/** Final result produced by the ScoreCalculator. */
export interface ScoreResult {
  /** Overall numeric score in [0, 100]. */
  score: number;
  /** Whether the stroke passed (score >= threshold AND order gate OK). */
  passed: boolean;
  /** Aggregated error codes from all validators. */
  errors: StrokeErrorCode[];
  /** Per-component scores in [0, 1]. */
  metricScores: MetricScores;
  /** Effective weights used (after renormalization if direction excluded). */
  effectiveWeights: ScoreWeights;
  /** Whether direction was excluded from scoring. */
  directionExcluded: boolean;
  /** Whether the stroke-order hard gate failed. */
  strokeOrderFailed: boolean;
  /** Algorithm version tag (PRD section 20.6). */
  algorithmVersion: string;
  /** Pass threshold used. */
  passThreshold: number;
}

/**
 * Compute the overall score for a single stroke.
 *
 * @param metricScores - Per-metric component scores in [0, 1].
 * @param errors - Aggregated error codes from all validators.
 * @param flags - Direction exclusion and stroke-order gate flags.
 * @param options - Weight profile and pass threshold.
 * @returns ScoreResult with overall score, pass/fail, and metadata.
 */
export function calculateScore(
  metricScores: MetricScores,
  errors: StrokeErrorCode[],
  flags: ScoreFlags,
  options: ScoreCalculatorOptions = {},
): ScoreResult {
  const weights = options.weights ?? DEFAULT_WEIGHTS;
  const passThreshold = options.passThreshold ?? DEFAULT_PASS_THRESHOLD;

  // Renormalize weights when direction is excluded.
  const effectiveWeights = flags.directionExcluded
    ? renormalizeWeights(weights)
    : normalizeWeights(weights);

  // Compute weighted sum of component scores.
  let weightedSum = 0;
  weightedSum += effectiveWeights.trajectory * clamp01(metricScores.trajectory);
  weightedSum += effectiveWeights.endpoints * clamp01(metricScores.endpoints);
  weightedSum += effectiveWeights.length * clamp01(metricScores.length);
  weightedSum += effectiveWeights.coverage * clamp01(metricScores.coverage);

  if (!flags.directionExcluded) {
    weightedSum += effectiveWeights.direction * clamp01(metricScores.direction);
  }

  // Scale to 0..100.
  const score = Math.round(clamp01(weightedSum) * 100);

  // Hard gate: stroke order failure always fails the stroke.
  const passed = !flags.strokeOrderFailed && score >= passThreshold;

  return {
    score,
    passed,
    errors: [...errors],
    metricScores: { ...metricScores },
    effectiveWeights,
    directionExcluded: flags.directionExcluded,
    strokeOrderFailed: flags.strokeOrderFailed,
    algorithmVersion: ALGORITHM_VERSION,
    passThreshold,
  };
}

/**
 * Build MetricScores from raw StrokeEvaluationMetrics produced by the
 * per-stroke validators.
 *
 * Each component is mapped to a 0..1 score:
 * - trajectory: trajectoryDistance (normalized DTW cost) -> 1 - distance
 * - endpoints: average of (1 - startDistance/maxDist) and (1 - endDistance/maxDist)
 * - direction: directionSimilarity (already 0..1, or -1..1 clamped)
 * - length: min(lengthRatio, 1/lengthRatio) — 1 when ratio is 1, decays both ways
 * - coverage: coverage (already 0..1)
 */
export function buildMetricScores(metrics: StrokeEvaluationMetrics): MetricScores {
  // Trajectory: metrics.trajectoryDistance is the normalized DTW cost in [0, 1].
  const trajectory = metrics.trajectoryDistance !== undefined
    ? clamp01(1 - metrics.trajectoryDistance)
    : 0;

  // Endpoints: combine start and end distance into a single 0..1 score.
  // Distances are in normalized [0, 1] coordinates; max plausible distance ~ sqrt(2).
  const maxEndpointDistance = Math.SQRT2;
  const startScore = metrics.startDistance !== undefined
    ? clamp01(1 - metrics.startDistance / maxEndpointDistance)
    : 0;
  const endScore = metrics.endDistance !== undefined
    ? clamp01(1 - metrics.endDistance / maxEndpointDistance)
    : 0;
  const endpoints = (startScore + endScore) / 2;

  // Direction: already in [-1, 1] from DirectionValidator; clamp to [0, 1].
  const direction = metrics.directionSimilarity !== undefined
    ? clamp01((metrics.directionSimilarity + 1) / 2)
    : 0;

  // Length: ratio of user length to reference length. Score is 1 when ratio = 1,
  // decays symmetrically on both sides. Use min(ratio, 1/ratio).
  const lengthRatio = metrics.lengthRatio ?? 0;
  const length = lengthRatio > 0
    ? clamp01(Math.min(lengthRatio, 1 / lengthRatio))
    : 0;

  // Coverage: already in [0, 1].
  const coverage = clamp01(metrics.coverage ?? 0);

  return { trajectory, endpoints, direction, length, coverage };
}

/**
 * Renormalize weights after excluding the direction component.
 * Redistributes direction's weight proportionally across the remaining four.
 */
function renormalizeWeights(weights: ScoreWeights): ScoreWeights {
  const remaining =
    weights.trajectory + weights.endpoints + weights.length + weights.coverage;

  if (remaining <= 0) {
    // Fallback: equal weights across the four active components.
    return {
      trajectory: 0.25,
      endpoints: 0.25,
      direction: 0,
      length: 0.25,
      coverage: 0.25,
    };
  }

  return {
    trajectory: weights.trajectory / remaining,
    endpoints: weights.endpoints / remaining,
    direction: 0,
    length: weights.length / remaining,
    coverage: weights.coverage / remaining,
  };
}

/**
 * Normalize weights to sum to 1.0 (handles caller-supplied profiles that
 * do not sum exactly to 1 due to rounding).
 */
function normalizeWeights(weights: ScoreWeights): ScoreWeights {
  const total =
    weights.trajectory +
    weights.endpoints +
    weights.direction +
    weights.length +
    weights.coverage;

  if (total <= 0) {
    return { ...DEFAULT_WEIGHTS };
  }

  return {
    trajectory: weights.trajectory / total,
    endpoints: weights.endpoints / total,
    direction: weights.direction / total,
    length: weights.length / total,
    coverage: weights.coverage / total,
  };
}

function clamp01(value: number): number {
  if (value < 0) return 0;
  if (value > 1) return 1;
  return value;
}