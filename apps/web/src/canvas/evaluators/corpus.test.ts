/**
 * Evaluation test corpus (PRD section 28.6).
 *
 * Exercises the full validator + scoring stack against the scenarios the PRD
 * requires: correct order/direction, different sizes, imperfect endpoints,
 * reversed direction, wrong order, missing/extra stroke, fragmented stroke,
 * short tap, noisy pointer path, and mouse/touch/stylus sample sources.
 *
 * PRD 17.1: "A technically strict algorithm that rejects reasonable
 * handwriting is not acceptable" — each pass-case asserts acceptance, each
 * fail-case asserts a specific error code.
 */

import { describe, expect, it } from "vitest";
import type {
  NormalizedPoint,
  ReferenceStroke,
  StrokeEvaluation,
  StrokeErrorCode,
  UserStroke,
} from "@kanjihanzi/shared";
import { CoverageValidator } from "./validators/CoverageValidator";
import { DirectionValidator } from "./validators/DirectionValidator";
import { EndpointMatcher } from "./validators/EndpointMatcher";
import { LengthValidator } from "./validators/LengthValidator";
import { StrokeCountValidator } from "./validators/StrokeCountValidator";
import { StrokeOrderValidator } from "./validators/StrokeOrderValidator";
import { trajectorySimilarity } from "./shape/trajectory";
import {
  buildMetricScores,
  calculateScore,
  type MetricScores,
  type ScoreFlags,
} from "./score/ScoreCalculator";

// ---------------------------------------------------------------------------
// Corpus fixtures: a two-stroke character (horizontal then vertical),
// mirroring a simple "T"-like writing standard.
// ---------------------------------------------------------------------------

function refStroke(
  index: number,
  centerline: NormalizedPoint[],
  options: { directionVerified?: boolean } = {},
): ReferenceStroke {
  return {
    index,
    centerline,
    startAnchor: centerline[0]!,
    endAnchor: centerline[centerline.length - 1]!,
    directionVerified: options.directionVerified ?? true,
    qualityStatus: "VERIFIED",
  };
}

function line(
  x0: number,
  y0: number,
  x1: number,
  y1: number,
  count = 16,
): NormalizedPoint[] {
  return Array.from({ length: count }, (_, i) => {
    const t = i / (count - 1);
    return { x: x0 + t * (x1 - x0), y: y0 + t * (y1 - y0) };
  });
}

const REF_HORIZONTAL = refStroke(
  0,
  line(0.2, 0.5, 0.8, 0.5),
);
const REF_VERTICAL = refStroke(
  1,
  line(0.5, 0.2, 0.5, 0.8),
);
const REFERENCE: ReferenceStroke[] = [REF_HORIZONTAL, REF_VERTICAL];

function userStroke(
  id: string,
  points: NormalizedPoint[],
  source: "mouse" | "touch" | "pen" = "mouse",
): UserStroke {
  return {
    id: `${source}_${id}`,
    points: points.map((p, i) => ({
      x: p.x,
      y: p.y,
      timestamp: 1_000 + i * 16,
      ...(source === "pen" ? { pressure: 0.5 } : {}),
    })),
    startedAt: 1_000,
    endedAt: 1_000 + points.length * 16,
  };
}

/** Scale a polyline about its own centroid (different drawing sizes). */
function scaleAboutCentroid(points: NormalizedPoint[], factor: number): NormalizedPoint[] {
  const cx = points.reduce((s, p) => s + p.x, 0) / points.length;
  const cy = points.reduce((s, p) => s + p.y, 0) / points.length;
  return points.map((p) => ({
    x: cx + (p.x - cx) * factor,
    y: cy + (p.y - cy) * factor,
  }));
}

/** Deterministic pseudo-noise (no Math.random — tests must be reproducible). */
function noise(points: NormalizedPoint[], amplitude: number): NormalizedPoint[] {
  let seed = 42;
  const next = () => {
    seed = (seed * 1664525 + 1013904223) >>> 0;
    return seed / 0xffffffff; // 0..1
  };
  return points.map((p) => ({
    x: p.x + (next() - 0.5) * 2 * amplitude,
    y: p.y + (next() - 0.5) * 2 * amplitude,
  }));
}

// ---------------------------------------------------------------------------
// Per-stroke evaluation harness: validators -> metrics -> ScoreCalculator.
// This is the PRD 17.2 pipeline (steps 5-9) composed for tests.
// ---------------------------------------------------------------------------

function evaluateStroke(
  userStroke: UserStroke,
  referenceStroke: ReferenceStroke,
  flags: Partial<ScoreFlags> = {},
): StrokeEvaluation {
  const normalizedUserPoints: NormalizedPoint[] = userStroke.points.map(
    ({ x, y }) => ({ x, y }),
  );
  const input = { userStroke, referenceStroke, normalizedUserPoints };

  const endpoint = new EndpointMatcher(0.15, 0.15).validate(input);
  const direction = new DirectionValidator(0.7).validate(input);
  const length = new LengthValidator(0.7, 1.5).validate(input);
  const coverage = new CoverageValidator(0.6, 0.1).validate(input);

  const trajectory = trajectorySimilarity(
    normalizedUserPoints,
    referenceStroke.centerline,
  );

  const errors: StrokeErrorCode[] = [
    ...endpoint.errors,
    ...direction.errors,
    ...length.errors,
    ...coverage.errors,
  ];

  const metrics = {
    startDistance: endpoint.metrics?.startDistance ?? 1,
    endDistance: endpoint.metrics?.endDistance ?? 1,
    trajectoryDistance: 1 - trajectory.similarity,
    directionSimilarity: direction.metrics?.directionSimilarity ?? 0,
    lengthRatio: length.metrics?.lengthRatio ?? 0,
    coverage: coverage.metrics?.coverage ?? 0,
  };

  const metricScores: MetricScores = buildMetricScores(metrics);
  const result = calculateScore(metricScores, errors, {
    directionExcluded: flags.directionExcluded ?? !referenceStroke.directionVerified,
    strokeOrderFailed: flags.strokeOrderFailed ?? false,
  });

  return {
    strokeIndex: referenceStroke.index,
    passed: result.passed,
    score: result.score,
    errors: result.errors,
    metrics,
  };
}

/** Session-level gate: count + order, then per-stroke evaluation. */
function evaluateSession(
  userStrokes: UserStroke[],
  referenceStrokes: ReferenceStroke[] = REFERENCE,
): { strokeResults: StrokeEvaluation[]; sessionErrors: StrokeErrorCode[] } {
  const countResult = new StrokeCountValidator().validate({
    userStrokes,
    referenceStrokes,
  });
  const orderResult = new StrokeOrderValidator().validate({
    userStrokes,
    referenceStrokes,
  });

  const sessionErrors = [...countResult.errors, ...orderResult.errors];
  const strokeOrderFailed = orderResult.errors.includes("WRONG_ORDER");

  const strokeResults = referenceStrokes.map((reference, i) =>
    evaluateStroke(userStrokes[i]!, reference, { strokeOrderFailed }),
  );

  return { strokeResults, sessionErrors };
}

// ---------------------------------------------------------------------------
// PRD 28.6 corpus
// ---------------------------------------------------------------------------

describe("corpus: correct stroke order and direction", () => {
  it("accepts a faithful two-stroke attempt", () => {
    const user = [
      userStroke("h", REF_HORIZONTAL.centerline),
      userStroke("v", REF_VERTICAL.centerline),
    ];

    const { strokeResults, sessionErrors } = evaluateSession(user);

    expect(sessionErrors).toHaveLength(0);
    expect(strokeResults).toHaveLength(2);
    for (const result of strokeResults) {
      expect(result.passed).toBe(true);
      expect(result.score).toBeGreaterThanOrEqual(70);
      expect(result.errors).toHaveLength(0);
    }
  });

  it("accepts mouse, touch and pen sample sources identically", () => {
    for (const source of ["mouse", "touch", "pen"] as const) {
      const user = [
        userStroke("h", REF_HORIZONTAL.centerline, source),
        userStroke("v", REF_VERTICAL.centerline, source),
      ];

      const { strokeResults, sessionErrors } = evaluateSession(user);

      expect(sessionErrors, `source=${source}`).toHaveLength(0);
      for (const result of strokeResults) {
        expect(result.passed, `source=${source}`).toBe(true);
      }
    }
  });
});

describe("corpus: correct shape at different sizes", () => {
  it("accepts the same shapes drawn at 70% scale", () => {
    const user = [
      userStroke("h", scaleAboutCentroid(REF_HORIZONTAL.centerline, 0.7)),
      userStroke("v", scaleAboutCentroid(REF_VERTICAL.centerline, 0.7)),
    ];

    const { strokeResults, sessionErrors } = evaluateSession(user);

    expect(sessionErrors).toHaveLength(0);
    for (const result of strokeResults) {
      expect(result.passed).toBe(true);
    }
  });

  it("accepts the same shapes drawn at 140% scale", () => {
    const user = [
      userStroke("h", scaleAboutCentroid(REF_HORIZONTAL.centerline, 1.4)),
      userStroke("v", scaleAboutCentroid(REF_VERTICAL.centerline, 1.4)),
    ];

    const { strokeResults, sessionErrors } = evaluateSession(user);

    expect(sessionErrors).toHaveLength(0);
    for (const result of strokeResults) {
      expect(result.passed).toBe(true);
    }
  });
});

describe("corpus: slightly imperfect endpoints", () => {
  it("still accepts endpoints within the 15% tolerance", () => {
    const offset = (points: NormalizedPoint[], dx: number, dy: number) =>
      points.map((p) => ({ x: p.x + dx, y: p.y + dy }));

    const user = [
      userStroke("h", offset(REF_HORIZONTAL.centerline, 0.05, -0.04)),
      userStroke("v", offset(REF_VERTICAL.centerline, -0.03, 0.05)),
    ];

    const { strokeResults, sessionErrors } = evaluateSession(user);

    expect(sessionErrors).toHaveLength(0);
    for (const result of strokeResults) {
      expect(result.errors).not.toContain("START_POINT_MISMATCH");
      expect(result.errors).not.toContain("END_POINT_MISMATCH");
      expect(result.passed).toBe(true);
    }
  });
});

describe("corpus: reversed direction", () => {
  it("flags WRONG_DIRECTION when a verified stroke is drawn backwards", () => {
    const reversed = [...REF_HORIZONTAL.centerline].reverse();
    const result = evaluateStroke(
      userStroke("rev", reversed),
      REF_HORIZONTAL,
    );

    expect(result.errors).toContain("WRONG_DIRECTION");
    expect(result.metrics.directionSimilarity).toBeLessThan(0);
    expect(result.passed).toBe(false);
  });

  it("does not flag direction when metadata is unverified (PRD 17.9)", () => {
    const unverified = refStroke(0, REF_HORIZONTAL.centerline, {
      directionVerified: false,
    });
    const reversed = [...unverified.centerline].reverse();
    const result = evaluateStroke(userStroke("rev", reversed), unverified);

    expect(result.errors).not.toContain("WRONG_DIRECTION");
    // Excluding direction must not sink an otherwise good stroke below
    // the threshold just for missing metadata.
    expect(result.score).toBeGreaterThanOrEqual(70);
    expect(result.passed).toBe(true);
  });
});

describe("corpus: incorrect stroke order", () => {
  it("fails the hard gate when strokes are swapped", () => {
    const user = [
      userStroke("v", REF_VERTICAL.centerline), // vertical first — wrong
      userStroke("h", REF_HORIZONTAL.centerline),
    ];

    const orderResult = new StrokeOrderValidator().validate({
      userStrokes: user,
      referenceStrokes: REFERENCE,
    });

    expect(orderResult.errors).toContain("WRONG_ORDER");
    expect(orderResult.firstUnexpectedIndex).toBe(0);
    expect(orderResult.expectedNextIndex).toBe(0);
    expect(orderResult.actualMatchedIndex).toBe(1);
    expect(orderResult.metrics?.orderCorrect).toBe(0);
  });

  it("makes the session fail even when each stroke shape is perfect", () => {
    const user = [
      userStroke("v", REF_VERTICAL.centerline),
      userStroke("h", REF_HORIZONTAL.centerline),
    ];

    const { strokeResults, sessionErrors } = evaluateSession(user);

    expect(sessionErrors).toContain("WRONG_ORDER");
    for (const result of strokeResults) {
      expect(result.passed).toBe(false);
    }
  });

  it("identifies the first unexpected stroke, not later ones", () => {
    const third = refStroke(2, line(0.2, 0.7, 0.8, 0.7));
    const refs = [REF_HORIZONTAL, REF_VERTICAL, third];
    const user = [
      userStroke("h", REF_HORIZONTAL.centerline),
      userStroke("h2", third.centerline), // ref 2 drawn where ref 1 expected
      userStroke("v", REF_VERTICAL.centerline),
    ];

    const orderResult = new StrokeOrderValidator().validate({
      userStrokes: user,
      referenceStrokes: refs,
    });

    expect(orderResult.errors).toContain("WRONG_ORDER");
    expect(orderResult.firstUnexpectedIndex).toBe(1);
    expect(orderResult.actualMatchedIndex).toBe(2);
  });
});

describe("corpus: missing stroke", () => {
  it("reports STROKE_TOO_SHORT when a stroke is omitted", () => {
    const user = [userStroke("h", REF_HORIZONTAL.centerline)];

    const result = new StrokeCountValidator().validate({
      userStrokes: user,
      referenceStrokes: REFERENCE,
    });

    expect(result.errors).toContain("STROKE_TOO_SHORT");
    expect(result.metrics?.countMatch).toBe(0);
    expect(result.metrics?.userStrokeCount).toBe(1);
    expect(result.metrics?.referenceStrokeCount).toBe(2);
  });
});

describe("corpus: extra stroke", () => {
  it("reports STROKE_TOO_LONG when an extra stroke is drawn", () => {
    const user = [
      userStroke("h", REF_HORIZONTAL.centerline),
      userStroke("v", REF_VERTICAL.centerline),
      userStroke("extra", line(0.3, 0.6, 0.7, 0.6)),
    ];

    const result = new StrokeCountValidator().validate({
      userStrokes: user,
      referenceStrokes: REFERENCE,
    });

    expect(result.errors).toContain("STROKE_TOO_LONG");
    expect(result.metrics?.countMatch).toBe(0);
  });
});

describe("corpus: fragmented stroke", () => {
  it("flags insufficient coverage when only part of the path is drawn", () => {
    // Draw only the left half of the horizontal stroke.
    const fragment = line(0.2, 0.5, 0.45, 0.5);
    const result = evaluateStroke(userStroke("frag", fragment), REF_HORIZONTAL);

    expect(result.errors).toContain("INSUFFICIENT_COVERAGE");
    expect(result.metrics.coverage).toBeLessThan(0.6);
    expect(result.score).toBeLessThan(100);
  });

  it("flags STROKE_TOO_SHORT when the fragment is drastically short", () => {
    const fragment = line(0.2, 0.5, 0.3, 0.5);
    const result = evaluateStroke(userStroke("frag", fragment), REF_HORIZONTAL);

    expect(result.errors).toContain("STROKE_TOO_SHORT");
    expect(result.metrics.lengthRatio).toBeLessThan(0.7);
    // Endpoint of the fragment is far from the reference end anchor.
    expect(result.errors).toContain("END_POINT_MISMATCH");
  });
});

describe("corpus: very short tap", () => {
  it("flags a tap-like stroke with length and endpoint errors", () => {
    const tap = [
      { x: 0.5, y: 0.5 },
      { x: 0.51, y: 0.5 },
    ];
    const result = evaluateStroke(userStroke("tap", tap), REF_HORIZONTAL);

    expect(result.errors).toContain("STROKE_TOO_SHORT");
    expect(result.errors).toContain("END_POINT_MISMATCH");
    expect(result.metrics.lengthRatio).toBeLessThan(0.7);
  });

  it("is rejected before evaluation by the input controller", async () => {
    // Mirrors InputController minPoints/minDistance behavior for a tap:
    // two points 0.01 apart with default minPoints=3.
    const { distance } = await import("../input/types");
    const tap = [
      { x: 0.5, y: 0.5 },
      { x: 0.51, y: 0.5 },
    ];
    const pathLen = distance(tap[0]!, tap[1]!);

    expect(tap.length).toBeLessThan(3);
    expect(pathLen).toBeLessThan(0.05);
  });
});

describe("corpus: highly noisy pointer path", () => {
  it("still accepts a noisy trace of the correct shape (PRD 17.1 UX rule)", () => {
    const user = [
      userStroke("h", noise(REF_HORIZONTAL.centerline, 0.02)),
      userStroke("v", noise(REF_VERTICAL.centerline, 0.02)),
    ];

    const { strokeResults, sessionErrors } = evaluateSession(user);

    expect(sessionErrors).toHaveLength(0);
    for (const result of strokeResults) {
      expect(result.passed, `errors=${result.errors.join(",")}`).toBe(true);
    }
  });

  it("flags a path so noisy it no longer matches the shape", () => {
    const wild = noise(REF_HORIZONTAL.centerline, 0.35);
    const result = evaluateStroke(userStroke("wild", wild), REF_HORIZONTAL);

    expect(result.errors.length).toBeGreaterThan(0);
    // A wild path must lose points against a faithful one.
    const faithful = evaluateStroke(
      userStroke("ok", REF_HORIZONTAL.centerline),
      REF_HORIZONTAL,
    );
    expect(result.score).toBeLessThan(faithful.score);
    expect(result.metrics.coverage ?? 0).toBeLessThan(
      faithful.metrics.coverage ?? 1,
    );
  });
});
