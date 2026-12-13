/**
 * Unit tests for arc-length resampling (PRD section 17.6).
 */

import { describe, expect, it } from "vitest";
import {
  DEFAULT_RESAMPLE_POINT_COUNT,
  MAX_RESAMPLE_POINT_COUNT,
  MIN_RESAMPLE_POINT_COUNT,
  resampleStroke,
} from "./resample";
import { distance, pathLength } from "./metrics";
import type { NormalizedPoint } from "./types";

/** Dense sample of the unit square perimeter (closed loop). */
function squarePerimeter(samplesPerSide = 50): NormalizedPoint[] {
  const points: NormalizedPoint[] = [];
  const sides: [number, number][][] = [
    // Walk the four edges, skipping duplicate corners.
    Array.from({ length: samplesPerSide }, (_, i) => [i / samplesPerSide, 0]),
    Array.from({ length: samplesPerSide }, (_, i) => [1, i / samplesPerSide]),
    Array.from({ length: samplesPerSide }, (_, i) => [
      1 - i / samplesPerSide,
      1,
    ]),
    Array.from({ length: samplesPerSide }, (_, i) => [
      0,
      1 - i / samplesPerSide,
    ]),
  ];
  for (const side of sides) {
    for (const [x, y] of side) points.push({ x, y });
  }
  points.push({ x: 0, y: 0 }); // close the loop
  return points;
}

/**
 * Arc-length position of `point` along `path`, or -1 when the point does
 * not lie on the path (within a small tolerance).
 */
function arcPositionOnPath(
  point: NormalizedPoint,
  path: readonly NormalizedPoint[],
): number {
  const tolerance = 1e-9;
  let cumulative = 0;
  for (let i = 1; i < path.length; i++) {
    const a = path[i - 1];
    const b = path[i];
    const abx = b.x - a.x;
    const aby = b.y - a.y;
    const segLength = Math.hypot(abx, aby);
    if (segLength === 0) continue;

    const apx = point.x - a.x;
    const apy = point.y - a.y;
    // Perpendicular distance from point to the infinite line ab.
    const cross = Math.abs(abx * apy - aby * apx);
    if (cross / segLength > tolerance) {
      cumulative += segLength;
      continue;
    }
    // Projection must fall within the segment.
    const t = (apx * abx + apy * aby) / (segLength * segLength);
    if (t < -tolerance || t > 1 + tolerance) {
      cumulative += segLength;
      continue;
    }

    return cumulative + t * segLength;
  }
  return -1;
}

describe("resampleStroke", () => {
  it("returns an empty array for empty input", () => {
    expect(resampleStroke([])).toEqual([]);
  });

  it("returns the default number of copies for a single point", () => {
    const result = resampleStroke([{ x: 0.4, y: 0.6 }]);
    expect(result).toHaveLength(DEFAULT_RESAMPLE_POINT_COUNT);
    for (const p of result) {
      expect(p).toEqual({ x: 0.4, y: 0.6 });
    }
  });

  it("returns copies of the point for a zero-length stroke", () => {
    const points = Array.from({ length: 4 }, () => ({ x: 0.5, y: 0.5 }));
    const result = resampleStroke(points);
    expect(result).toHaveLength(DEFAULT_RESAMPLE_POINT_COUNT);
    expect(result.every((p) => p.x === 0.5 && p.y === 0.5)).toBe(true);
  });

  it("produces exactly the default point count for a normal stroke", () => {
    const result = resampleStroke(squarePerimeter());
    expect(result).toHaveLength(DEFAULT_RESAMPLE_POINT_COUNT);
  });

  it("honors a custom pointCount inside the PRD range", () => {
    expect(resampleStroke(squarePerimeter(), { pointCount: 32 })).toHaveLength(
      32,
    );
    expect(resampleStroke(squarePerimeter(), { pointCount: 64 })).toHaveLength(
      64,
    );
  });

  it("clamps pointCount to the PRD range [32, 64]", () => {
    expect(
      resampleStroke(squarePerimeter(), { pointCount: 4 }),
    ).toHaveLength(MIN_RESAMPLE_POINT_COUNT);
    expect(
      resampleStroke(squarePerimeter(), { pointCount: 500 }),
    ).toHaveLength(MAX_RESAMPLE_POINT_COUNT);
    expect(
      resampleStroke(squarePerimeter(), { pointCount: 40.6 }),
    ).toHaveLength(41);
  });

  it("falls back to the default for non-finite pointCount", () => {
    expect(
      resampleStroke(squarePerimeter(), { pointCount: Number.NaN }),
    ).toHaveLength(DEFAULT_RESAMPLE_POINT_COUNT);
    expect(
      resampleStroke(squarePerimeter(), { pointCount: Number.POSITIVE_INFINITY }),
    ).toHaveLength(DEFAULT_RESAMPLE_POINT_COUNT);
  });

  it("preserves the exact endpoints of the input", () => {
    const input = squarePerimeter();
    const result = resampleStroke(input);
    expect(result[0]).toEqual(input[0]);
    expect(result[result.length - 1]).toEqual(input[input.length - 1]);
  });

  it("places each point at an equal arc-length position along the original path", () => {
    const input = squarePerimeter();
    const result = resampleStroke(input, { pointCount: 48 });
    const total = pathLength(input);
    const step = total / (result.length - 1);

    // The final point of a closed loop coincides with the first, so its
    // arc position is ambiguous; verify all other points instead.
    for (let i = 0; i < result.length - 1; i++) {
      const position = arcPositionOnPath(result[i], input);
      expect(position).toBeGreaterThanOrEqual(0);
      expect(position).toBeCloseTo(i * step, 6);
    }
  });

  it("keeps every resampled point on the original path", () => {
    const input = squarePerimeter();
    const result = resampleStroke(input, { pointCount: 64 });
    for (const point of result) {
      expect(arcPositionOnPath(point, input)).toBeGreaterThanOrEqual(0);
    }
  });

  it("does not lengthen the path (chords never exceed arc length)", () => {
    const input = squarePerimeter();
    const result = resampleStroke(input, { pointCount: 64 });
    expect(pathLength(result)).toBeLessThanOrEqual(pathLength(input) + 1e-9);
    // Corner-cutting shortens chords, but only mildly for a convex square.
    expect(pathLength(result)).toBeGreaterThan(pathLength(input) * 0.95);
  });

  it("resamples a straight line to evenly spaced points", () => {
    const line: NormalizedPoint[] = Array.from({ length: 100 }, (_, i) => ({
      x: i / 99,
      y: 0,
    }));
    const result = resampleStroke(line, { pointCount: 32 });
    expect(result).toHaveLength(32);
    for (let i = 0; i < 32; i++) {
      expect(result[i].x).toBeCloseTo(i / 31, 6);
      expect(result[i].y).toBeCloseTo(0, 10);
    }
  });

  it("does not mutate the input array", () => {
    const input = squarePerimeter();
    const snapshot = input.map((p) => ({ ...p }));
    resampleStroke(input);
    expect(input).toEqual(snapshot);
  });

  it("exported bounds are consistent", () => {
    expect(MIN_RESAMPLE_POINT_COUNT).toBe(32);
    expect(MAX_RESAMPLE_POINT_COUNT).toBe(64);
    expect(DEFAULT_RESAMPLE_POINT_COUNT).toBeGreaterThanOrEqual(
      MIN_RESAMPLE_POINT_COUNT,
    );
    expect(DEFAULT_RESAMPLE_POINT_COUNT).toBeLessThanOrEqual(
      MAX_RESAMPLE_POINT_COUNT,
    );
  });
});
