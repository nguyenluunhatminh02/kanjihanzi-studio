/**
 * Unit tests for coordinate normalization utilities (PRD sections 16.5, 17.4).
 */

import { describe, expect, it } from "vitest";
import {
  createPointerSample,
  denormalizePoint,
  fromSourceCoordinates,
  normalizePoint,
} from "./coordinates";

/** Build a minimal DOMRect-like object for tests. */
function makeRect(
  left: number,
  top: number,
  width: number,
  height: number,
): DOMRect {
  return {
    left,
    top,
    width,
    height,
    right: left + width,
    bottom: top + height,
    x: left,
    y: top,
    toJSON: () => ({}),
  } as DOMRect;
}

describe("normalizePoint", () => {
  it("maps a point inside the rect to the 0..1 space", () => {
    const rect = makeRect(0, 0, 400, 400);
    expect(normalizePoint(200, 100, rect)).toEqual({ x: 0.5, y: 0.25 });
  });

  it("accounts for a non-zero rect origin", () => {
    const rect = makeRect(100, 50, 200, 100);
    expect(normalizePoint(200, 100, rect)).toEqual({ x: 0.5, y: 0.5 });
  });

  it("clamps points outside the rect to the 0..1 range", () => {
    const rect = makeRect(0, 0, 100, 100);
    expect(normalizePoint(-10, -20, rect)).toEqual({ x: 0, y: 0 });
    expect(normalizePoint(150, 200, rect)).toEqual({ x: 1, y: 1 });
  });

  it("returns the exact corners", () => {
    const rect = makeRect(10, 20, 200, 100);
    expect(normalizePoint(10, 20, rect)).toEqual({ x: 0, y: 0 });
    expect(normalizePoint(210, 120, rect)).toEqual({ x: 1, y: 1 });
  });

  it("rejects a zero-width rect", () => {
    const rect = makeRect(0, 0, 0, 400);
    expect(normalizePoint(10, 10, rect)).toBeNull();
  });

  it("rejects a zero-height rect", () => {
    const rect = makeRect(0, 0, 400, 0);
    expect(normalizePoint(10, 10, rect)).toBeNull();
  });

  it("rejects a fully degenerate rect", () => {
    const rect = makeRect(0, 0, 0, 0);
    expect(normalizePoint(0, 0, rect)).toBeNull();
  });

  it("rejects a rect with negative dimensions", () => {
    const rect = makeRect(0, 0, -100, 400);
    expect(normalizePoint(10, 10, rect)).toBeNull();
  });
});

describe("denormalizePoint", () => {
  it("converts normalized coordinates back to pixel space", () => {
    expect(denormalizePoint({ x: 0.5, y: 0.25 }, 400, 400)).toEqual({
      x: 200,
      y: 100,
    });
  });

  it("maps corners to the canvas bounds", () => {
    expect(denormalizePoint({ x: 0, y: 0 }, 300, 150)).toEqual({
      x: 0,
      y: 0,
    });
    expect(denormalizePoint({ x: 1, y: 1 }, 300, 150)).toEqual({
      x: 300,
      y: 150,
    });
  });

  it("round-trips with normalizePoint for an interior point", () => {
    const rect = makeRect(0, 0, 640, 480);
    const normalized = normalizePoint(320, 240, rect);
    expect(normalized).not.toBeNull();
    const pixel = denormalizePoint(normalized!, rect.width, rect.height);
    expect(pixel).toEqual({ x: 320, y: 240 });
  });
});

describe("createPointerSample", () => {
  it("creates a sample with normalized coordinates and a timestamp", () => {
    const rect = makeRect(0, 0, 400, 400);
    const before = Date.now();
    const sample = createPointerSample(100, 200, rect);
    const after = Date.now();

    expect(sample).not.toBeNull();
    expect(sample!.x).toBeCloseTo(0.25, 10);
    expect(sample!.y).toBeCloseTo(0.5, 10);
    expect(sample!.timestamp).toBeGreaterThanOrEqual(before);
    expect(sample!.timestamp).toBeLessThanOrEqual(after);
    expect(sample!.pressure).toBeUndefined();
  });

  it("includes positive pressure", () => {
    const rect = makeRect(0, 0, 400, 400);
    const sample = createPointerSample(100, 200, rect, 0.75);
    expect(sample!.pressure).toBe(0.75);
  });

  it("omits zero pressure", () => {
    const rect = makeRect(0, 0, 400, 400);
    const sample = createPointerSample(100, 200, rect, 0);
    expect(sample!.pressure).toBeUndefined();
  });

  it("returns null for an invalid rect", () => {
    const rect = makeRect(0, 0, 0, 400);
    expect(createPointerSample(10, 10, rect)).toBeNull();
  });
});

describe("fromSourceCoordinates", () => {
  it("normalizes points from a declared source coordinate system", () => {
    expect(fromSourceCoordinates({ x: 50, y: 25 }, 100, 100)).toEqual({
      x: 0.5,
      y: 0.25,
    });
  });

  it("clamps out-of-range source points", () => {
    expect(fromSourceCoordinates({ x: -10, y: 150 }, 100, 100)).toEqual({
      x: 0,
      y: 1,
    });
  });

  it("returns the origin for a degenerate source size", () => {
    expect(fromSourceCoordinates({ x: 10, y: 10 }, 0, 100)).toEqual({
      x: 0,
      y: 0,
    });
    expect(fromSourceCoordinates({ x: 10, y: 10 }, 100, -1)).toEqual({
      x: 0,
      y: 0,
    });
  });
});
