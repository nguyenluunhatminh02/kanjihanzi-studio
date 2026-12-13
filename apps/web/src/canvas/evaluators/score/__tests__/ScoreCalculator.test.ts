/**
 * Unit tests for ScoreCalculator with known inputs (PRD section 17.9).
 */

import { describe, expect, it } from 'vitest';
import {
  ALGORITHM_VERSION,
  DEFAULT_PASS_THRESHOLD,
  DEFAULT_WEIGHTS,
  buildMetricScores,
  calculateScore,
  type MetricScores,
  type ScoreFlags,
} from '../ScoreCalculator';

const perfectMetrics: MetricScores = {
  trajectory: 1,
  endpoints: 1,
  direction: 1,
  length: 1,
  coverage: 1,
};

const zeroMetrics: MetricScores = {
  trajectory: 0,
  endpoints: 0,
  direction: 0,
  length: 0,
  coverage: 0,
};

const noFlags: ScoreFlags = {
  directionExcluded: false,
  strokeOrderFailed: false,
};

describe('constants', () => {
  it('exposes algorithmVersion stroke-eval-1.0.0', () => {
    expect(ALGORITHM_VERSION).toBe('stroke-eval-1.0.0');
  });

  it('uses pass threshold 70 by default', () => {
    expect(DEFAULT_PASS_THRESHOLD).toBe(70);
  });

  it('uses weight profile 35/25/20/10/10', () => {
    expect(DEFAULT_WEIGHTS.trajectory).toBeCloseTo(0.35, 10);
    expect(DEFAULT_WEIGHTS.endpoints).toBeCloseTo(0.25, 10);
    expect(DEFAULT_WEIGHTS.direction).toBeCloseTo(0.2, 10);
    expect(DEFAULT_WEIGHTS.length).toBeCloseTo(0.1, 10);
    expect(DEFAULT_WEIGHTS.coverage).toBeCloseTo(0.1, 10);

    const total =
      DEFAULT_WEIGHTS.trajectory +
      DEFAULT_WEIGHTS.endpoints +
      DEFAULT_WEIGHTS.direction +
      DEFAULT_WEIGHTS.length +
      DEFAULT_WEIGHTS.coverage;
    expect(total).toBeCloseTo(1, 10);
  });
});

describe('calculateScore', () => {
  it('returns 100 and passed for perfect metrics', () => {
    const result = calculateScore(perfectMetrics, [], noFlags);
    expect(result.score).toBe(100);
    expect(result.passed).toBe(true);
    expect(result.errors).toEqual([]);
    expect(result.algorithmVersion).toBe('stroke-eval-1.0.0');
    expect(result.passThreshold).toBe(70);
    expect(result.strokeOrderFailed).toBe(false);
    expect(result.directionExcluded).toBe(false);
  });

  it('returns 0 and failed for zero metrics', () => {
    const result = calculateScore(zeroMetrics, ['SHAPE_MISMATCH'], noFlags);
    expect(result.score).toBe(0);
    expect(result.passed).toBe(false);
    expect(result.errors).toEqual(['SHAPE_MISMATCH']);
  });

  it('computes known weighted score for partial metrics', () => {
    // trajectory=1 (0.35), endpoints=0.5 (0.125), direction=0 (0),
    // length=1 (0.10), coverage=0.8 (0.08) → 0.35 + 0.125 + 0 + 0.10 + 0.08 = 0.655 → 66
    const metrics: MetricScores = {
      trajectory: 1,
      endpoints: 0.5,
      direction: 0,
      length: 1,
      coverage: 0.8,
    };
    const result = calculateScore(metrics, [], noFlags);
    expect(result.score).toBe(66);
    expect(result.passed).toBe(false); // 66 < 70
  });

  it('passes when score meets the default threshold exactly', () => {
    // Need weighted sum = 0.70 exactly.
    // Set trajectory=1 (0.35), endpoints=1 (0.25), direction=0.5 (0.10),
    // length=1 (0.10), coverage=0 (0) → 0.35+0.25+0.10+0.10 = 0.80 → 80
    // Better: trajectory=1 (0.35), endpoints=1 (0.25), direction=0 (0), length=1 (0.10),
    // coverage=0 → 0.70 → 70 exactly.
    const metrics: MetricScores = {
      trajectory: 1,
      endpoints: 1,
      direction: 0,
      length: 1,
      coverage: 0,
    };
    const result = calculateScore(metrics, [], noFlags);
    expect(result.score).toBe(70);
    expect(result.passed).toBe(true);
  });

  it('fails just below the threshold', () => {
    // trajectory=1 (0.35), endpoints=1 (0.25), direction=0, length=0.9 (0.09),
    // coverage=0.9 (0.09) → 0.35+0.25+0.09+0.09 = 0.78 → 78. Need lower.
    // trajectory=1 (0.35), endpoints=0.8 (0.20), direction=0, length=1 (0.10),
    // coverage=0.4 (0.04) → 0.35+0.20+0.10+0.04 = 0.69 → 69
    const metrics: MetricScores = {
      trajectory: 1,
      endpoints: 0.8,
      direction: 0,
      length: 1,
      coverage: 0.4,
    };
    const result = calculateScore(metrics, [], noFlags);
    expect(result.score).toBe(69);
    expect(result.passed).toBe(false);
  });

  it('accepts a configurable pass threshold', () => {
    const metrics: MetricScores = {
      trajectory: 1,
      endpoints: 1,
      direction: 1,
      length: 1,
      coverage: 1,
    };
    // Perfect score passes any threshold <= 100.
    const result = calculateScore(metrics, [], noFlags, { passThreshold: 95 });
    expect(result.passThreshold).toBe(95);
    expect(result.passed).toBe(true);

    // Zero score fails any positive threshold.
    const fail = calculateScore(zeroMetrics, [], noFlags, { passThreshold: 10 });
    expect(fail.passed).toBe(false);
  });

  it('applies the stroke-order hard gate regardless of score', () => {
    const result = calculateScore(perfectMetrics, ['WRONG_ORDER'], {
      directionExcluded: false,
      strokeOrderFailed: true,
    });
    expect(result.score).toBe(100); // score still computed
    expect(result.passed).toBe(false); // but gate forces failure
    expect(result.strokeOrderFailed).toBe(true);
    expect(result.errors).toContain('WRONG_ORDER');
  });

  it('passes the gate when stroke order is valid', () => {
    const result = calculateScore(perfectMetrics, [], {
      directionExcluded: false,
      strokeOrderFailed: false,
    });
    expect(result.passed).toBe(true);
    expect(result.strokeOrderFailed).toBe(false);
  });

  it('renormalizes weights when direction is excluded', () => {
    const metrics: MetricScores = {
      trajectory: 1,
      endpoints: 1,
      direction: 0.5, // would contribute 0.10 if included, but excluded
      length: 1,
      coverage: 1,
    };

    const result = calculateScore(metrics, [], {
      directionExcluded: true,
      strokeOrderFailed: false,
    });

    // Effective weights: remaining sum = 0.35 + 0.25 + 0.10 + 0.10 = 0.80
    expect(result.effectiveWeights.direction).toBe(0);
    expect(result.effectiveWeights.trajectory).toBeCloseTo(0.35 / 0.8, 10);
    expect(result.effectiveWeights.endpoints).toBeCloseTo(0.25 / 0.8, 10);
    expect(result.effectiveWeights.length).toBeCloseTo(0.1 / 0.8, 10);
    expect(result.effectiveWeights.coverage).toBeCloseTo(0.1 / 0.8, 10);

    // Sum of effective weights = 1.
    const sum =
      result.effectiveWeights.trajectory +
      result.effectiveWeights.endpoints +
      result.effectiveWeights.length +
      result.effectiveWeights.coverage;
    expect(sum).toBeCloseTo(1, 10);

    // All active components are 1 → score = 100 regardless of direction value.
    expect(result.score).toBe(100);
    expect(result.directionExcluded).toBe(true);

    // Same metrics with direction included would score:
    // 0.35*1 + 0.25*1 + 0.2*0.5 + 0.1*1 + 0.1*1 = 0.35+0.25+0.1+0.1+0.1 = 0.90 → 90
    const withDirection = calculateScore(metrics, [], noFlags);
    expect(withDirection.score).toBe(90);
    expect(withDirection.directionExcluded).toBe(false);
  });

  it('does not penalize the user for excluded direction metadata', () => {
    // User draws perfectly; direction metadata unavailable.
    const result = calculateScore(perfectMetrics, [], {
      directionExcluded: true,
      strokeOrderFailed: false,
    });
    expect(result.score).toBe(100);
    expect(result.passed).toBe(true);
  });

  it('accepts a custom weight profile', () => {
    // Equal weights 0.2 each.
    const weights = {
      trajectory: 0.2,
      endpoints: 0.2,
      direction: 0.2,
      length: 0.2,
      coverage: 0.2,
    };
    const metrics: MetricScores = {
      trajectory: 1,
      endpoints: 1,
      direction: 0,
      length: 1,
      coverage: 1,
    };
    // 0.2 * (1+1+0+1+1) = 0.8 → 80
    const result = calculateScore(metrics, [], noFlags, { weights });
    expect(result.score).toBe(80);
  });

  it('returns a defensive copy of errors', () => {
    const errors: Array<'SHAPE_MISMATCH'> = ['SHAPE_MISMATCH'];
    const result = calculateScore(perfectMetrics, errors, noFlags);
    expect(result.errors).toEqual(errors);
    expect(result.errors).not.toBe(errors);
  });
});

describe('buildMetricScores', () => {
  it('maps perfect metrics to all-1 component scores', () => {
    const scores = buildMetricScores({
      startDistance: 0,
      endDistance: 0,
      trajectoryDistance: 0,
      directionSimilarity: 1,
      lengthRatio: 1,
      coverage: 1,
    });
    expect(scores.trajectory).toBeCloseTo(1, 10);
    expect(scores.endpoints).toBeCloseTo(1, 10);
    expect(scores.direction).toBeCloseTo(1, 10);
    expect(scores.length).toBeCloseTo(1, 10);
    expect(scores.coverage).toBeCloseTo(1, 10);
  });

  it('maps zero metrics to all-0 component scores', () => {
    const scores = buildMetricScores({
      startDistance: Math.SQRT2,
      endDistance: Math.SQRT2,
      trajectoryDistance: 1,
      directionSimilarity: -1,
      lengthRatio: 0,
      coverage: 0,
    });
    expect(scores.trajectory).toBeCloseTo(0, 10);
    expect(scores.endpoints).toBeCloseTo(0, 10);
    expect(scores.direction).toBeCloseTo(0, 10);
    expect(scores.length).toBe(0);
    expect(scores.coverage).toBe(0);
  });

  it('converts trajectoryDistance as 1 - distance', () => {
    const scores = buildMetricScores({ trajectoryDistance: 0.3 });
    expect(scores.trajectory).toBeCloseTo(0.7, 10);
  });

  it('treats length ratio symmetrically', () => {
    const twice = buildMetricScores({ lengthRatio: 2 });
    const half = buildMetricScores({ lengthRatio: 0.5 });
    expect(twice.length).toBeCloseTo(0.5, 10);
    expect(half.length).toBeCloseTo(0.5, 10);
  });

  it('maps directionSimilarity from [-1, 1] to [0, 1]', () => {
    expect(buildMetricScores({ directionSimilarity: -1 }).direction).toBe(0);
    expect(buildMetricScores({ directionSimilarity: 0 }).direction).toBeCloseTo(0.5, 10);
    expect(buildMetricScores({ directionSimilarity: 1 }).direction).toBe(1);
  });

  it('uses 0 defaults for missing metrics', () => {
    const scores = buildMetricScores({});
    expect(scores.trajectory).toBe(0);
    expect(scores.endpoints).toBe(0);
    expect(scores.direction).toBe(0);
    expect(scores.length).toBe(0);
    expect(scores.coverage).toBe(0);
  });
});
