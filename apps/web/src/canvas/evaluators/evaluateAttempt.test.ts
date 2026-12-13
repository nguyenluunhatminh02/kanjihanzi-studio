/**
 * Integration tests for evaluateAttempt — the PRD 17.2 pipeline exercised
 * end-to-end against the PRD 28.6 evaluation test corpus:
 *
 * - correct stroke order and direction
 * - correct shape at different sizes
 * - slightly imperfect endpoints
 * - reversed direction
 * - incorrect stroke order
 * - missing stroke
 * - extra stroke
 * - fragmented stroke
 * - very short tap
 * - highly noisy pointer path
 * - mouse, touch and stylus sample sources
 *
 * PRD 28.6: "A technically strict algorithm that rejects reasonable
 * handwriting is not acceptable" — pass cases must be accepted, fail cases
 * must carry the specific documented error code.
 */

import { describe, expect, it } from "vitest";
import type {
  CharacterStrokeData,
  NormalizedPoint,
  ReferenceStroke,
  UserStroke,
} from "@kanjihanzi/shared";
import { evaluateAttempt } from "./index";

// ---------------------------------------------------------------------------
// Fixtures: a two-stroke character (horizontal then vertical).
// ---------------------------------------------------------------------------

function refStroke(index: number, centerline: NormalizedPoint[]): ReferenceStroke {
  return {
    index,
    centerline,
    startAnchor: centerline[0]!,
    endAnchor: centerline[centerline.length - 1]!,
    directionVerified: true,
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

const REF_HORIZONTAL = refStroke(0, line(0.2, 0.5, 0.8, 0.5));
const REF_VERTICAL = refStroke(1, line(0.5, 0.2, 0.5, 0.8));
const REFERENCE: ReferenceStroke[] = [REF_HORIZONTAL, REF_VERTICAL];

const STROKE_DATA: CharacterStrokeData = {
  characterId: "00000000-0000-4000-8000-000000000001",
  scriptVariant: "JAPANESE_KANJI",
  writingStandard: "JIS X 0208",
  datasetVersion: "test-1.0.0",
  coordinateSystem: { width: 1024, height: 1024 },
  strokeCount: 2,
  strokes: REFERENCE,
};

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

function scaleAboutCentroid(
  points: NormalizedPoint[],
  factor: number,
): NormalizedPoint[] {
  const cx = points.reduce((s, p) => s + p.x, 0) / points.length;
  const cy = points.reduce((s, p) => s + p.y, 0) / points.length;
  return points.map((p) => ({
    x: cx + (p.x - cx) * factor,
    y: cy + (p.y - cy) * factor,
  }));
}

/** Deterministic pseudo-noise (tests must be reproducible). */
function noise(points: NormalizedPoint[], amplitude: number): NormalizedPoint[] {
  let seed = 42;
  const next = () => {
    seed = (seed * 1664525 + 1013904223) >>> 0;
    return seed / 0xffffffff;
  };
  return points.map((p) => ({
    x: p.x + (next() - 0.5) * 2 * amplitude,
    y: p.y + (next() - 0.5) * 2 * amplitude,
  }));
}

const correctAttempt = () => [
  userStroke("h", REF_HORIZONTAL.centerline),
  userStroke("v", REF_VERTICAL.centerline),
];

// ---------------------------------------------------------------------------
// PRD 28.6 corpus through evaluateAttempt
// ---------------------------------------------------------------------------

describe("evaluateAttempt: correct stroke order and direction", () => {
  it("passes a faithful two-stroke attempt", () => {
    const result = evaluateAttempt(correctAttempt(), STROKE_DATA);

    expect(result.sessionErrors).toHaveLength(0);
    expect(result.order.correct).toBe(true);
    expect(result.result).toBe("PASSED");
    expect(result.passed).toBe(true);
    expect(result.passedStrokes).toBe(2);
    expect(result.totalStrokes).toBe(2);
    expect(result.overallScore).toBeGreaterThanOrEqual(70);
    expect(result.strokes).toHaveLength(2);
    for (const stroke of result.strokes) {
      expect(stroke.passed, stroke.feedback).toBe(true);
      expect(stroke.errors).toHaveLength(0);
      expect(stroke.feedback.length).toBeGreaterThan(0);
    }
    expect(result.feedback).toContain("passed");
  });

  it("produces metrics within the shared attempt schema ranges", () => {
    const result = evaluateAttempt(correctAttempt(), STROKE_DATA);
    for (const stroke of result.strokes) {
      expect(stroke.score).toBeGreaterThanOrEqual(0);
      expect(stroke.score).toBeLessThanOrEqual(100);
      expect(stroke.metrics.coverage).toBeGreaterThanOrEqual(0);
      expect(stroke.metrics.coverage).toBeLessThanOrEqual(1);
      expect(stroke.metrics.trajectoryDistance).toBeGreaterThanOrEqual(0);
      if (stroke.metrics.directionSimilarity !== undefined) {
        expect(stroke.metrics.directionSimilarity).toBeGreaterThanOrEqual(0);
        expect(stroke.metrics.directionSimilarity).toBeLessThanOrEqual(1);
      }
    }
    expect(result.algorithmVersion).toBe("stroke-eval-1.0.0");
  });

  it("accepts mouse, touch and pen sample sources identically", () => {
    for (const source of ["mouse", "touch", "pen"] as const) {
      const result = evaluateAttempt(
        [
          userStroke("h", REF_HORIZONTAL.centerline, source),
          userStroke("v", REF_VERTICAL.centerline, source),
        ],
        STROKE_DATA,
      );
      expect(result.result, `source=${source}`).toBe("PASSED");
    }
  });
});

describe("evaluateAttempt: correct shape at different sizes", () => {
  it("accepts the same shapes drawn at 75% scale", () => {
    const result = evaluateAttempt(
      [
        userStroke("h", scaleAboutCentroid(REF_HORIZONTAL.centerline, 0.75)),
        userStroke("v", scaleAboutCentroid(REF_VERTICAL.centerline, 0.75)),
      ],
      STROKE_DATA,
    );
    expect(result.result).toBe("PASSED");
  });

  it("accepts the same shapes drawn at 130% scale", () => {
    const result = evaluateAttempt(
      [
        userStroke("h", scaleAboutCentroid(REF_HORIZONTAL.centerline, 1.3)),
        userStroke("v", scaleAboutCentroid(REF_VERTICAL.centerline, 1.3)),
      ],
      STROKE_DATA,
    );
    expect(result.result).toBe("PASSED");
  });
});

describe("evaluateAttempt: slightly imperfect endpoints", () => {
  it("still passes endpoints within the 15% tolerance", () => {
    const offset = (points: NormalizedPoint[], dx: number, dy: number) =>
      points.map((p) => ({ x: p.x + dx, y: p.y + dy }));

    const result = evaluateAttempt(
      [
        userStroke("h", offset(REF_HORIZONTAL.centerline, 0.05, -0.04)),
        userStroke("v", offset(REF_VERTICAL.centerline, -0.03, 0.05)),
      ],
      STROKE_DATA,
    );

    expect(result.result).toBe("PASSED");
    for (const stroke of result.strokes) {
      expect(stroke.errors).not.toContain("START_POINT_MISMATCH");
      expect(stroke.errors).not.toContain("END_POINT_MISMATCH");
    }
  });
});

describe("evaluateAttempt: reversed direction", () => {
  it("flags WRONG_DIRECTION and fails the attempt", () => {
    const reversed = [...REF_HORIZONTAL.centerline].reverse();
    const result = evaluateAttempt(
      [userStroke("rev", reversed), userStroke("v", REF_VERTICAL.centerline)],
      STROKE_DATA,
    );

    const stroke0 = result.strokes[0]!;
    expect(stroke0.errors).toContain("WRONG_DIRECTION");
    expect(stroke0.passed).toBe(false);
    // Shared contract requires directionSimilarity in 0..1.
    expect(stroke0.metrics.directionSimilarity).toBeLessThanOrEqual(0.5);
    expect(result.result).not.toBe("PASSED");
    expect(result.passed).toBe(false);
  });

  it("does not flag direction when metadata is unverified (PRD 17.9)", () => {
    const unverified: CharacterStrokeData = {
      ...STROKE_DATA,
      strokes: [
        { ...REF_HORIZONTAL, directionVerified: false },
        REF_VERTICAL,
      ],
    };
    const reversed = [...REF_HORIZONTAL.centerline].reverse();
    const result = evaluateAttempt(
      [userStroke("rev", reversed), userStroke("v", REF_VERTICAL.centerline)],
      unverified,
    );

    expect(result.strokes[0]!.errors).not.toContain("WRONG_DIRECTION");
    // Exclusion must not sink an otherwise good stroke below the threshold
    // just because reference metadata is missing.
    expect(result.strokes[0]!.passed).toBe(true);
    expect(result.strokes[0]!.score).toBeGreaterThanOrEqual(70);
    expect(result.strokes[0]!.metrics.directionSimilarity).toBeUndefined();
  });
});

describe("evaluateAttempt: incorrect stroke order", () => {
  it("fails the hard gate when strokes are swapped", () => {
    const result = evaluateAttempt(
      [
        userStroke("v", REF_VERTICAL.centerline), // vertical first — wrong
        userStroke("h", REF_HORIZONTAL.centerline),
      ],
      STROKE_DATA,
    );

    expect(result.order.correct).toBe(false);
    expect(result.order.firstUnexpectedIndex).toBe(0);
    expect(result.order.expectedNextIndex).toBe(0);
    expect(result.order.actualMatchedIndex).toBe(1);
    expect(result.sessionErrors).toContain("WRONG_ORDER");
    expect(result.result).not.toBe("PASSED");
    expect(result.feedback).toContain("order");
  });

  it("marks the unexpected stroke with WRONG_ORDER even when shapes are perfect", () => {
    const result = evaluateAttempt(
      [
        userStroke("v", REF_VERTICAL.centerline),
        userStroke("h", REF_HORIZONTAL.centerline),
      ],
      STROKE_DATA,
    );

    const unexpected = result.strokes[result.order.actualMatchedIndex!]!;
    expect(unexpected.errors).toContain("WRONG_ORDER");
    expect(unexpected.passed).toBe(false);
    expect(unexpected.feedback).toContain("out of order");
  });

  it("identifies the first unexpected stroke, not later ones", () => {
    const third = refStroke(2, line(0.2, 0.7, 0.8, 0.7));
    const data: CharacterStrokeData = {
      ...STROKE_DATA,
      strokeCount: 3,
      strokes: [REF_HORIZONTAL, REF_VERTICAL, third],
    };
    const result = evaluateAttempt(
      [
        userStroke("h", REF_HORIZONTAL.centerline),
        userStroke("h2", third.centerline), // ref 2 drawn where ref 1 expected
        userStroke("v", REF_VERTICAL.centerline),
      ],
      data,
    );

    expect(result.order.correct).toBe(false);
    expect(result.order.firstUnexpectedIndex).toBe(1);
    expect(result.order.expectedNextIndex).toBe(1);
    expect(result.order.actualMatchedIndex).toBe(2);
  });
});

describe("evaluateAttempt: missing stroke", () => {
  it("reports INCOMPLETE with STROKE_TOO_SHORT when a stroke is omitted", () => {
    const result = evaluateAttempt([userStroke("h", REF_HORIZONTAL.centerline)], STROKE_DATA);

    expect(result.result).toBe("INCOMPLETE");
    expect(result.passed).toBe(false);
    expect(result.sessionErrors).toContain("STROKE_TOO_SHORT");
    expect(result.missingStrokes).toBe(1);
    expect(result.passedStrokes).toBeLessThan(result.totalStrokes);

    const missing = result.strokes[1]!;
    expect(missing.passed).toBe(false);
    expect(missing.score).toBe(0);
    expect(missing.feedback).toContain("missing");
    expect(result.feedback).toContain("2 strokes");
  });

  it("treats an empty attempt as INCOMPLETE", () => {
    const result = evaluateAttempt([], STROKE_DATA);
    expect(result.result).toBe("INCOMPLETE");
    expect(result.missingStrokes).toBe(2);
    expect(result.feedback).toContain("Nothing was drawn");
  });
});

describe("evaluateAttempt: extra stroke", () => {
  it("reports STROKE_TOO_LONG and fails when an extra stroke is drawn", () => {
    const result = evaluateAttempt(
      [
        userStroke("h", REF_HORIZONTAL.centerline),
        userStroke("v", REF_VERTICAL.centerline),
        userStroke("extra", line(0.3, 0.6, 0.7, 0.6)),
      ],
      STROKE_DATA,
    );

    expect(result.sessionErrors).toContain("STROKE_TOO_LONG");
    expect(result.extraStrokes).toBe(1);
    expect(result.result).not.toBe("PASSED");
    expect(result.passed).toBe(false);
    expect(result.feedback).toContain("extra");
  });
});

describe("evaluateAttempt: fragmented stroke", () => {
  it("fails a stroke drawn only along part of the path", () => {
    const fragment = line(0.2, 0.5, 0.45, 0.5);
    const result = evaluateAttempt(
      [userStroke("frag", fragment), userStroke("v", REF_VERTICAL.centerline)],
      STROKE_DATA,
    );

    expect(result.result).not.toBe("PASSED");
    const stroke0 = result.strokes[0]!;
    expect(stroke0.passed).toBe(false);
    expect(stroke0.errors).toContain("INSUFFICIENT_COVERAGE");
    expect(stroke0.metrics.coverage).toBeLessThan(0.6);
    expect(stroke0.feedback.length).toBeGreaterThan(0);
  });

  it("flags a drastically short fragment with STROKE_TOO_SHORT", () => {
    const fragment = line(0.2, 0.5, 0.3, 0.5);
    const result = evaluateAttempt(
      [userStroke("frag", fragment), userStroke("v", REF_VERTICAL.centerline)],
      STROKE_DATA,
    );

    const stroke0 = result.strokes[0]!;
    expect(stroke0.errors).toContain("STROKE_TOO_SHORT");
    expect(stroke0.metrics.lengthRatio).toBeLessThan(0.7);
    expect(result.result).not.toBe("PASSED");
  });
});

describe("evaluateAttempt: very short tap", () => {
  it("rejects a tap-like stroke with length and endpoint errors", () => {
    const tap: NormalizedPoint[] = [
      { x: 0.5, y: 0.5 },
      { x: 0.51, y: 0.5 },
    ];
    const singleStrokeData: CharacterStrokeData = {
      ...STROKE_DATA,
      strokeCount: 1,
      strokes: [REF_HORIZONTAL],
    };
    const result = evaluateAttempt([userStroke("tap", tap)], singleStrokeData);

    expect(result.result).not.toBe("PASSED");
    const stroke0 = result.strokes[0]!;
    expect(stroke0.passed).toBe(false);
    expect(stroke0.errors).toContain("STROKE_TOO_SHORT");
    expect(stroke0.metrics.lengthRatio).toBeLessThan(0.7);
  });
});

describe("evaluateAttempt: highly noisy pointer path", () => {
  it("still accepts a noisy trace of the correct shape (PRD 17.1 UX rule)", () => {
    const result = evaluateAttempt(
      [
        userStroke("h", noise(REF_HORIZONTAL.centerline, 0.02)),
        userStroke("v", noise(REF_VERTICAL.centerline, 0.02)),
      ],
      STROKE_DATA,
    );

    expect(result.sessionErrors).toHaveLength(0);
    expect(result.result).toBe("PASSED");
    for (const stroke of result.strokes) {
      expect(stroke.passed, `errors=${stroke.errors.join(",")}`).toBe(true);
    }
  });

  it("fails a path so noisy it no longer matches the shape", () => {
    const wild = noise(REF_HORIZONTAL.centerline, 0.35);
    const result = evaluateAttempt(
      [userStroke("wild", wild), userStroke("v", REF_VERTICAL.centerline)],
      STROKE_DATA,
    );

    expect(result.result).not.toBe("PASSED");
    const stroke0 = result.strokes[0]!;
    expect(stroke0.errors.length).toBeGreaterThan(0);
    expect(stroke0.passed).toBe(false);
  });
});

describe("evaluateAttempt: feedback coverage (PRD 17.10)", () => {
  it("gives every stroke a non-empty readable message", () => {
    const result = evaluateAttempt(
      [
        userStroke("v", REF_VERTICAL.centerline),
        userStroke("h", REF_HORIZONTAL.centerline),
      ],
      STROKE_DATA,
    );

    for (const stroke of result.strokes) {
      expect(stroke.feedback.trim().length).toBeGreaterThan(0);
      expect(typeof stroke.feedback).toBe("string");
    }
    expect(result.feedback.trim().length).toBeGreaterThan(0);
  });

  it("matches the PRD 17.10 example message for END + SHAPE errors", async () => {
    const { formatStrokeFeedback } = await import("./feedback");
    expect(
      formatStrokeFeedback(["END_POINT_MISMATCH", "SHAPE_MISMATCH"]),
    ).toBe("The stroke is close, but its ending position needs improvement.");
  });
});
