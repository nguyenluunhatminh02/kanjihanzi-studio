/**
 * Unit tests for path metrics: distance, path length and bounding box
 * (PRD sections 17.5-17.6 evaluation helpers).
 */

import { describe, expect, it } from 'vitest';
import { boundingBox, distance, pathLength } from './metrics';

describe('distance', () => {
  it('computes Euclidean distance', () => {
    expect(distance({ x: 0, y: 0 }, { x: 3, y: 4 })).toBe(5);
  });

  it('is zero for identical points', () => {
    expect(distance({ x: 0.3, y: 0.7 }, { x: 0.3, y: 0.7 })).toBe(0);
  });

  it('is symmetric', () => {
    const a = { x: 0.1, y: 0.2 };
    const b = { x: 0.5, y: 0.9 };
    expect(distance(a, b)).toBe(distance(b, a));
  });
});

describe('pathLength', () => {
  it('returns 0 for an empty polyline', () => {
    expect(pathLength([])).toBe(0);
  });

  it('returns 0 for a single point', () => {
    expect(pathLength([{ x: 0.5, y: 0.5 }])).toBe(0);
  });

  it('sums consecutive segment lengths', () => {
    const points = [
      { x: 0, y: 0 },
      { x: 3, y: 0 },
      { x: 3, y: 4 },
    ];
    expect(pathLength(points)).toBe(7);
  });

  it('measures a closed square as its perimeter', () => {
    const square = [
      { x: 0, y: 0 },
      { x: 1, y: 0 },
      { x: 1, y: 1 },
      { x: 0, y: 1 },
      { x: 0, y: 0 },
    ];
    expect(pathLength(square)).toBe(4);
  });

  it('returns 0 when all points coincide', () => {
    const points = Array.from({ length: 5 }, () => ({ x: 0.5, y: 0.5 }));
    expect(pathLength(points)).toBe(0);
  });
});

describe('boundingBox', () => {
  it('returns null for an empty input', () => {
    expect(boundingBox([])).toBeNull();
  });

  it('returns a zero-size box for a single point', () => {
    expect(boundingBox([{ x: 0.3, y: 0.7 }])).toEqual({
      minX: 0.3,
      minY: 0.7,
      maxX: 0.3,
      maxY: 0.7,
      width: 0,
      height: 0,
    });
  });

  it('computes extents over a point set', () => {
    const box = boundingBox([
      { x: 0.2, y: 0.8 },
      { x: 0.6, y: 0.1 },
      { x: 0.4, y: 0.5 },
    ]);
    expect(box).not.toBeNull();
    expect(box!.minX).toBe(0.2);
    expect(box!.minY).toBe(0.1);
    expect(box!.maxX).toBe(0.6);
    expect(box!.maxY).toBe(0.8);
    expect(box!.width).toBeCloseTo(0.4, 10);
    expect(box!.height).toBeCloseTo(0.7, 10);
  });

  it('handles negative coordinates', () => {
    const box = boundingBox([
      { x: -1, y: -2 },
      { x: 1, y: 2 },
    ]);
    expect(box).toEqual({
      minX: -1,
      minY: -2,
      maxX: 1,
      maxY: 2,
      width: 2,
      height: 4,
    });
  });

  it('does not mutate the input', () => {
    const points = [
      { x: 0.5, y: 0.5 },
      { x: 0.1, y: 0.9 },
    ];
    const snapshot = points.map((p) => ({ ...p }));
    boundingBox(points);
    expect(points).toEqual(snapshot);
  });
});
