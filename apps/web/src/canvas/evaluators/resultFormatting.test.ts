/**
 * Result formatting tests (PRD 28.2 "Result formatting", PRD 17.10/17.11,
 * PRD 20.6 attempt payload contract).
 *
 * There is no dedicated formatting module in apps/web yet, so these tests
 * exercise the shared @kanjihanzi/zod contracts that any formatter must
 * satisfy, plus the StrokeEvaluation shape the canvas produces.
 */

import { describe, expect, it } from "vitest";
import type {
  AttemptStrokeResult,
  StrokeEvaluation,
  StrokeEvaluationMetrics,
} from "@kanjihanzi/shared";
import {
  createAttemptRequestSchema,
  practiceResultSchema,
  strokeErrorCodeSchema,
} from "@kanjihanzi/shared";

const UUID = "3f6f4f5e-6f2f-4f5e-8f5e-6f4f5e6f4f5e";

/** Format a StrokeEvaluation into the submitted AttemptStrokeResult. */
function formatStrokeResult(evaluation: StrokeEvaluation): AttemptStrokeResult {
  return {
    strokeIndex: evaluation.strokeIndex,
    score: evaluation.score,
    passed: evaluation.passed,
    errors: evaluation.errors,
    metrics: evaluation.metrics,
  };
}

/** Build a valid attempt request around formatted stroke results. */
function buildAttempt(strokeResults: AttemptStrokeResult[], overrides: Record<string, unknown> = {}) {
  return {
    idempotencyKey: UUID,
    characterId: UUID,
    mode: "TRACE",
    datasetVersion: "v1",
    algorithmVersion: "stroke-eval-1.0.0",
    totalStrokes: strokeResults.length,
    passedStrokes: strokeResults.filter((s) => s.passed).length,
    mistakeCount: strokeResults.filter((s) => !s.passed).length,
    overallScore: 85,
    durationMs: 12_000,
    result: "PASSED",
    strokeResults,
    ...overrides,
  };
}

const passingStroke: AttemptStrokeResult = {
  strokeIndex: 0,
  score: 95,
  passed: true,
  errors: [],
  metrics: {
    startDistance: 0.02,
    endDistance: 0.03,
    trajectoryDistance: 0.05,
    directionSimilarity: 0.98,
    lengthRatio: 1.02,
    coverage: 0.97,
  },
};

const failingStroke: AttemptStrokeResult = {
  strokeIndex: 1,
  score: 58,
  passed: false,
  errors: ["END_POINT_MISMATCH", "SHAPE_MISMATCH"],
  metrics: { endDistance: 0.22, coverage: 0.5 },
};

describe("stroke error codes (PRD 17.10)", () => {
  it("accepts all eight documented codes", () => {
    const codes = [
      "WRONG_ORDER",
      "WRONG_DIRECTION",
      "START_POINT_MISMATCH",
      "END_POINT_MISMATCH",
      "SHAPE_MISMATCH",
      "STROKE_TOO_SHORT",
      "STROKE_TOO_LONG",
      "INSUFFICIENT_COVERAGE",
    ];

    for (const code of codes) {
      expect(strokeErrorCodeSchema.safeParse(code).success, code).toBe(true);
    }
  });

  it("rejects an unknown code", () => {
    expect(strokeErrorCodeSchema.safeParse("TOTAL_FAIL").success).toBe(false);
  });
});

describe("practice result values (PRD 17.11)", () => {
  it("accepts PASSED, NEEDS_IMPROVEMENT and INCOMPLETE", () => {
    for (const value of ["PASSED", "NEEDS_IMPROVEMENT", "INCOMPLETE"]) {
      expect(practiceResultSchema.safeParse(value).success, value).toBe(true);
    }
  });

  it("rejects other labels", () => {
    expect(practiceResultSchema.safeParse("FAILED").success).toBe(false);
  });
});

describe("formatStrokeResult", () => {
  it("carries strokeIndex, score, passed, errors and metrics through", () => {
    const evaluation: StrokeEvaluation = {
      strokeIndex: 1,
      passed: false,
      score: 58,
      errors: ["END_POINT_MISMATCH", "SHAPE_MISMATCH"],
      metrics: { endDistance: 0.22, coverage: 0.5 },
    };

    const formatted = formatStrokeResult(evaluation);

    expect(formatted.strokeIndex).toBe(1);
    expect(formatted.score).toBe(58);
    expect(formatted.passed).toBe(false);
    expect(formatted.errors).toEqual([
      "END_POINT_MISMATCH",
      "SHAPE_MISMATCH",
    ]);
    expect(formatted.metrics).toEqual({ endDistance: 0.22, coverage: 0.5 });
  });

  it("produces a payload the shared attempt schema accepts", () => {
    const request = buildAttempt([passingStroke, failingStroke]);
    const parsed = createAttemptRequestSchema.safeParse(request);

    expect(parsed.success, JSON.stringify(parsed)).toBe(true);
  });

  it("emits integer scores within 0..100", () => {
    const evaluation: StrokeEvaluation = {
      strokeIndex: 0,
      passed: true,
      score: 100,
      errors: [],
      metrics: {},
    };

    const formatted = formatStrokeResult(evaluation);
    expect(Number.isInteger(formatted.score)).toBe(true);
    expect(formatted.score).toBeGreaterThanOrEqual(0);
    expect(formatted.score).toBeLessThanOrEqual(100);
  });
});

describe("attempt request contract (PRD 20.6)", () => {
  it("accepts a well-formed attempt", () => {
    const result = createAttemptRequestSchema.safeParse(
      buildAttempt([passingStroke, failingStroke]),
    );
    expect(result.success).toBe(true);
  });

  it("rejects an overall score outside 0..100", () => {
    const result = createAttemptRequestSchema.safeParse(
      buildAttempt([passingStroke], { overallScore: 120 }),
    );
    expect(result.success).toBe(false);
  });

  it("rejects passedStrokes greater than totalStrokes", () => {
    const result = createAttemptRequestSchema.safeParse(
      buildAttempt([passingStroke], { passedStrokes: 5, totalStrokes: 1 }),
    );
    expect(result.success).toBe(false);
  });

  it("rejects duplicate strokeIndex values", () => {
    const result = createAttemptRequestSchema.safeParse(
      buildAttempt([passingStroke, { ...passingStroke }]),
    );
    expect(result.success).toBe(false);
  });

  it("rejects a strokeIndex beyond totalStrokes", () => {
    const result = createAttemptRequestSchema.safeParse(
      buildAttempt([{ ...passingStroke, strokeIndex: 7 }], {
        totalStrokes: 2,
        passedStrokes: 1,
        mistakeCount: 1,
      }),
    );
    expect(result.success).toBe(false);
  });

  it("rejects a negative duration", () => {
    const result = createAttemptRequestSchema.safeParse(
      buildAttempt([passingStroke], { durationMs: -1 }),
    );
    expect(result.success).toBe(false);
  });

  it("rejects unknown top-level fields (strict schema)", () => {
    const result = createAttemptRequestSchema.safeParse(
      buildAttempt([passingStroke], { hacker: true }),
    );
    expect(result.success).toBe(false);
  });

  it("round-trips PRD 17.10 example metrics", () => {
    const metrics: StrokeEvaluationMetrics = {
      startDistance: 0.01,
      endDistance: 0.22,
      trajectoryDistance: 0.4,
      directionSimilarity: 0.9,
      lengthRatio: 0.95,
      coverage: 0.8,
    };

    const formatted = formatStrokeResult({
      strokeIndex: 2,
      passed: false,
      score: 58,
      errors: ["END_POINT_MISMATCH", "SHAPE_MISMATCH"],
      metrics,
    });

    const result = createAttemptRequestSchema.safeParse(
      buildAttempt([formatted], {
        totalStrokes: 4,
        passedStrokes: 3,
        mistakeCount: 1,
        overallScore: 74,
        result: "NEEDS_IMPROVEMENT",
      }),
    );

    expect(result.success, JSON.stringify(result)).toBe(true);
    expect(result.success && result.data.strokeResults[0]!.score).toBe(58);
  });
});
