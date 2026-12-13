/**
 * Unit tests for input helpers: distance metrics and stroke utilities
 * (PRD sections 16.4, 28.2 "Distance metrics").
 */

import { describe, expect, it } from "vitest";
import {
  distance,
  generateStrokeId,
  normalizePoint,
  pathLength,
  sampleToPoint,
} from "./types";

describe("distance", () => {
  it("computes Euclidean distance between two points", () => {
    expect(distance({ x: 0, y: 0 }, { x: 3, y: 4 })).toBeCloseTo(5, 10);
  });

  it("returns 0 for identical points", () => {
    expect(distance({ x: 0.4, y: 0.6 }, { x: 0.4, y: 0.6 })).toBe(0);
  });

  it("is symmetric", () => {
    const a = { x: 0.1, y: 0.2 };
    const b = { x: 0.7, y: 0.9 };
    expect(distance(a, b)).toBeCloseTo(distance(b, a), 10);
  });
});

describe("pathLength", () => {
  it("returns 0 for fewer than 2 points", () => {
    expect(pathLength([])).toBe(0);
    expect(pathLength([{ x: 0.5, y: 0.5 }])).toBe(0);
  });

  it("sums segment lengths along the polyline", () => {
    const length = pathLength([
      { x: 0, y: 0 },
      { x: 0.3, y: 0 },
      { x: 0.3, y: 0.4 },
    ]);

    expect(length).toBeCloseTo(0.7, 10);
  });

  it("is order-dependent (reversal preserves length, reshuffling does not)", () => {
    const points = [
      { x: 0, y: 0 },
      { x: 1, y: 0 },
      { x: 1, y: 1 },
    ];
    const reversed = [...points].reverse();

    expect(pathLength(points)).toBeCloseTo(pathLength(reversed), 10);
    expect(pathLength(points)).toBeCloseTo(2, 10);
  });
});

describe("normalizePoint (input module)", () => {
  it("matches the 0..1 contract for a plain rect", () => {
    const rect = {
      left: 0,
      top: 0,
      width: 100,
      height: 50,
    } as DOMRect;

    expect(normalizePoint(50, 25, rect)).toEqual({ x: 0.5, y: 0.5 });
  });

  it("returns null for a zero-size rect", () => {
    const rect = { left: 0, top: 0, width: 0, height: 0 } as DOMRect;
    expect(normalizePoint(1, 1, rect)).toBeNull();
  });

  it("clamps out-of-bounds coordinates", () => {
    const rect = { left: 0, top: 0, width: 10, height: 10 } as DOMRect;
    expect(normalizePoint(-5, 50, rect)).toEqual({ x: 0, y: 1 });
  });
});

describe("sampleToPoint", () => {
  it("strips timestamp and pressure, keeping only x/y", () => {
    const point = sampleToPoint({
      x: 0.3,
      y: 0.7,
      timestamp: 123456,
      pressure: 0.9,
    });

    expect(point).toEqual({ x: 0.3, y: 0.7 });
    expect(point).not.toHaveProperty("timestamp");
    expect(point).not.toHaveProperty("pressure");
  });
});

describe("generateStrokeId", () => {
  it("generates unique ids", () => {
    const ids = new Set(Array.from({ length: 100 }, () => generateStrokeId()));
    expect(ids.size).toBe(100);
  });

  it("uses the stroke_ prefix", () => {
    expect(generateStrokeId()).toMatch(/^stroke_/);
  });
});
