/**
 * Unit tests for stroke cleaning (PRD section 17.5).
 */

import { describe, expect, it } from "vitest";
import {
  cleanStroke,
  DEFAULT_CLEAN_MIN_DISTANCE,
  DEFAULT_CORNER_ANGLE_DEG,
} from "./clean";
import type { NormalizedPoint } from "./types";

/** Build a dense horizontal run from x=0 to x=1 at y=0 (21 samples). */
function horizontalRun(step = 0.05): NormalizedPoint[] {
  const points: NormalizedPoint[] = [];
  for (let x = 0; x <= 1 + 1e-9; x += step) {
    points.push({ x, y: 0 });
  }
  return points;
}

describe("cleanStroke", () => {
  it("returns an empty array for empty input", () => {
    expect(cleanStroke([])).toEqual([]);
  });

  it("passes through 1- and 2-point inputs unchanged", () => {
    const one = [{ x: 0.2, y: 0.3 }];
    expect(cleanStroke(one)).toEqual(one);

    const two = [
      { x: 0, y: 0 },
      { x: 1, y: 1 },
    ];
    expect(cleanStroke(two)).toEqual(two);
  });

  it("removes redundant points on a dense straight line", () => {
    const dense = horizontalRun(0.005); // 201 samples
    const cleaned = cleanStroke(dense);

    expect(cleaned.length).toBeLessThan(dense.length);
    expect(cleaned.length).toBeGreaterThan(2);
    // Endpoints survive.
    expect(cleaned[0]).toEqual(dense[0]);
    expect(cleaned[cleaned.length - 1]).toEqual(dense[dense.length - 1]);
  });

  it("keeps consecutive retained points at least minDistance apart", () => {
    const dense = horizontalRun(0.001);
    const cleaned = cleanStroke(dense, { minDistance: 0.02 });

    for (let i = 1; i < cleaned.length - 1; i++) {
      const gap = Math.abs(cleaned[i].x - cleaned[i - 1].x);
      expect(gap).toBeGreaterThanOrEqual(0.02 - 1e-12);
    }
  });

  it("preserves a sharp corner even when it sits inside the distance threshold", () => {
    // L-shape: short horizontal leg (0 -> 0.01) then long vertical leg.
    // The corner at (0.01, 0) is only 0.01 from the start, below the
    // default minDistance, but its 90-degree turn must be kept.
    const lShape: NormalizedPoint[] = [];
    for (let x = 0; x <= 0.01 + 1e-9; x += 0.001) {
      lShape.push({ x, y: 0 });
    }
    for (let y = 0.001; y <= 0.5 + 1e-9; y += 0.001) {
      lShape.push({ x: 0.01, y });
    }

    const cleaned = cleanStroke(lShape, { minDistance: 0.05 });
    const hasCorner = cleaned.some(
      (p) => Math.abs(p.x - 0.01) < 1e-9 && Math.abs(p.y) < 1e-9,
    );
    expect(hasCorner).toBe(true);
  });

  it("drops the corner when cornerAngleDeg is set impossibly high", () => {
    const lShape: NormalizedPoint[] = [];
    for (let x = 0; x <= 0.01 + 1e-9; x += 0.001) {
      lShape.push({ x, y: 0 });
    }
    for (let y = 0.001; y <= 0.5 + 1e-9; y += 0.001) {
      lShape.push({ x: 0.01, y });
    }

    const cleaned = cleanStroke(lShape, {
      minDistance: 0.05,
      cornerAngleDeg: 181, // unreachable: angles are <= 180
    });
    const hasCorner = cleaned.some(
      (p) => Math.abs(p.x - 0.01) < 1e-9 && Math.abs(p.y) < 1e-9,
    );
    expect(hasCorner).toBe(false);
  });

  it("always keeps the last point even when it is within minDistance", () => {
    const points: NormalizedPoint[] = [
      { x: 0, y: 0 },
      { x: 0.5, y: 0 },
      { x: 0.501, y: 0 }, // endpoint 0.001 past the previous point
    ];
    const cleaned = cleanStroke(points, { minDistance: 0.05 });
    expect(cleaned[cleaned.length - 1]).toEqual({ x: 0.501, y: 0 });
  });

  it("does not mutate the input array", () => {
    const dense = horizontalRun(0.005);
    const snapshot = dense.map((p) => ({ ...p }));
    cleanStroke(dense);
    expect(dense).toEqual(snapshot);
  });

  it("exposes sensible defaults", () => {
    expect(DEFAULT_CLEAN_MIN_DISTANCE).toBeGreaterThan(0);
    expect(DEFAULT_CORNER_ANGLE_DEG).toBeGreaterThan(0);
    expect(DEFAULT_CORNER_ANGLE_DEG).toBeLessThanOrEqual(180);
  });
});
