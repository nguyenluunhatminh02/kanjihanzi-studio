/**
 * Unit tests for ScoreCalculator (PRD section 17.9, 28.2 "Evaluation rules").
 *
 * Verifies the default weight profile, direction renormalization,
 * the stroke-order hard gate, and the pass threshold.
 */

import { describe, expect, it } from "vitest";
import type { StrokeErrorCode } from "@kanjihanzi/shared";
import {
  ALGORITHM_VERSION,
  DEFAULT_PASS_THRESHOLD,
  DEFAULT_WEIGHTS,
  buildMetricScores,
  calculateScore,
  type MetricScores,
  type ScoreFlags,
} from "./ScoreCalculator";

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

describe("default profile", () => {
  it("matches the PRD 17.9 weight table", () => {
    expect(DEFAULT_WEIGHTS).toEqual({
      trajectory: 0.35,
      endpoints: 0.25,
      direction: 0.2,
      length: 0.1,
      coverage: 0.1,
    });
  });

  it("weights sum to 1", () => {
    const total = Object.values(DEFAULT_WEIGHTS).reduce((a, b) => a + b, 0);
    expect(total).toBeCloseTo(1, 10);
  });

  it("uses a pass threshold of 70 and a version tag", () => {
    expect(DEFAULT_PASS_THRESHOLD).toBe(70);
    expect(ALGORITHM_VERSION).toBe("stroke-eval-1.0.0");
  });
});

describe("calculateScore", () => {
  it("scores perfect metrics as 100 and passes", () => {
    const result = calculateScore(perfectMetrics, [], noFlags);

    expect(result.score).toBe(100);
    expect(result.passed).toBe(true);
    expect(result.algorithmVersion).toBe(ALGORITHM_VERSION);
    expect(result.passThreshold).toBe(DEFAULT_PASS_THRESHOLD);
  });

  it("scores zero metrics as 0 and fails", () => {
    const result = calculateScore(zeroMetrics, [], noFlags);

    expect(result.score).toBe(0);
    expect(result.passed).toBe(false);
  });

  it("produces an integer score within [0, 100]", () => {
    const partial: MetricScores = {
      trajectory: 0.72,
      endpoints: 0.61,
      direction: 0.88,
      length: 0.9,
      coverage: 0.55,
    };

    const result = calculateScore(partial, [], noFlags);

    expect(Number.isInteger(result.score)).toBe(true);
    expect(result.score).toBeGreaterThanOrEqual(0);
    expect(result.score).toBeLessThanOrEqual(100);
  });

  it("applies the PRD weights: trajectory contributes 35 points at full value", () => {
    const onlyTrajectory: MetricScores = {
      trajectory: 1,
      endpoints: 0,
      direction: 0,
      length: 0,
      coverage: 0,
    };

    const result = calculateScore(onlyTrajectory, [], noFlags);
    expect(result.score).toBe(35);
    expect(result.passed).toBe(false); // 35 < 70
  });

  it("renormalizes weights when direction is excluded", () => {
    const result = calculateScore(perfectMetrics, [], {
      ...noFlags,
      directionExcluded: true,
    });

    expect(result.directionExcluded).toBe(true);
    expect(result.effectiveWeights.direction).toBe(0);
    expect(result.effectiveWeights.trajectory).toBeCloseTo(0.35 / 0.8, 10);
    expect(result.effectiveWeights.endpoints).toBeCloseTo(0.25 / 0.8, 10);

    const total =
      result.effectiveWeights.trajectory +
      result.effectiveWeights.endpoints +
      result.effectiveWeights.direction +
      result.effectiveWeights.length +
      result.effectiveWeights.coverage;
    expect(total).toBeCloseTo(1, 10);
  });

  it("does not penalize the user when direction metadata is missing", () => {
    // Perfect on every other metric, direction garbage — but excluded.
    const result = calculateScore(
      { ...perfectMetrics, direction: 0 },
      [],
      { ...noFlags, directionExcluded: true },
    );

    expect(result.score).toBe(100);
    expect(result.passed).toBe(true);
  });

  it("fails on the stroke-order hard gate regardless of score", () => {
    const result = calculateScore(perfectMetrics, ["WRONG_ORDER"], {
      ...noFlags,
      strokeOrderFailed: true,
    });

    expect(result.score).toBe(100);
    expect(result.passed).toBe(false);
    expect(result.strokeOrderFailed).toBe(true);
    expect(result.errors).toContain("WRONG_ORDER");
  });

  it("passes exactly at the threshold and fails just below it", () => {
    // Perfect metrics score 100: threshold 100 passes, 101 would too high —
    // use the trajectory-only profile (score 35) for the boundary instead.
    const atThreshold = calculateScore(perfectMetrics, [], noFlags, {
      passThreshold: 100,
    });
    expect(atThreshold.score).toBe(100);
    expect(atThreshold.passed).toBe(true);

    const profile: MetricScores = {
      trajectory: 1,
      endpoints: 0,
      direction: 0,
      length: 0,
      coverage: 0,
    };
    const boundary = calculateScore(profile, [], noFlags, { passThreshold: 35 });
    expect(boundary.score).toBe(35);
    expect(boundary.passed).toBe(true);

    const justBelow = calculateScore(profile, [], noFlags, {
      passThreshold: 36,
    });
    expect(justBelow.score).toBe(35);
    expect(justBelow.passed).toBe(false);
  });

  it("honors a custom pass threshold", () => {
    const result = calculateScore(perfectMetrics, [], noFlags, {
      passThreshold: 50,
    });
    expect(result.passThreshold).toBe(50);
    expect(result.passed).toBe(true);
  });

  it("copies errors defensively", () => {
    const errors: StrokeErrorCode[] = ["END_POINT_MISMATCH"];
    const result = calculateScore(perfectMetrics, errors, noFlags);

    errors.push("WRONG_ORDER");
    expect(result.errors).toEqual(["END_POINT_MISMATCH"]);
  });

  it("clamps out-of-range component scores to [0, 1]", () => {
    const wild: MetricScores = {
      trajectory: 5,
      endpoints: -1,
      direction: 2,
      length: 0.5,
      coverage: 0.5,
    };

    const result = calculateScore(wild, [], noFlags);

    expect(result.score).toBeGreaterThanOrEqual(0);
    expect(result.score).toBeLessThanOrEqual(100);
    // trajectory=1, endpoints=0, direction=1, length=0.5, coverage=0.5
    // 0.35 + 0 + 0.2 + 0.05 + 0.05 = 0.65 -> 65
    expect(result.score).toBe(65);
  });
});

describe("buildMetricScores", () => {
  it("maps a perfect validator metric set to all-1 components", () => {
    const metrics = buildMetricScores({
      startDistance: 0,
      endDistance: 0,
      trajectoryDistance: 0,
      directionSimilarity: 1,
      lengthRatio: 1,
      coverage: 1,
    });

    expect(metrics.trajectory).toBeCloseTo(1, 10);
    expect(metrics.endpoints).toBeCloseTo(1, 10);
    expect(metrics.direction).toBeCloseTo(1, 10);
    expect(metrics.length).toBeCloseTo(1, 10);
    expect(metrics.coverage).toBeCloseTo(1, 10);
  });

  it("treats missing metrics as 0 rather than crashing", () => {
    const metrics = buildMetricScores({});

    expect(metrics.trajectory).toBe(0);
    expect(metrics.endpoints).toBe(0);
    expect(metrics.direction).toBe(0);
    expect(metrics.length).toBe(0);
    expect(metrics.coverage).toBe(0);
  });

  it("decays length score symmetrically around ratio 1", () => {
    expect(buildMetricScores({ lengthRatio: 2 }).length).toBeCloseTo(0.5, 10);
    expect(buildMetricScores({ lengthRatio: 0.5 }).length).toBeCloseTo(0.5, 10);
    expect(buildMetricScores({ lengthRatio: 1 }).length).toBeCloseTo(1, 10);
    expect(buildMetricScores({ lengthRatio: 0 }).length).toBe(0);
  });

  it("maps negative direction similarity to a low score", () => {
    expect(
      buildMetricScores({ directionSimilarity: -1 }).direction,
    ).toBeCloseTo(0, 10);
    expect(
      buildMetricScores({ directionSimilarity: 0 }).direction,
    ).toBeCloseTo(0.5, 10);
  });

  it("keeps every component within [0, 1]", () => {
    const metrics = buildMetricScores({
      startDistance: 3,
      endDistance: -2,
      trajectoryDistance: 10,
      directionSimilarity: -5,
      lengthRatio: 100,
      coverage: 2,
    });

    for (const value of Object.values(metrics)) {
      expect(value).toBeGreaterThanOrEqual(0);
      expect(value).toBeLessThanOrEqual(1);
    }
  });
});
