import { describe, expect, it } from 'vitest';

import {
  InvalidCoordinateBoundsError,
  InvalidSourcePointError,
} from '../errors';
import {
  isNormalizedPoint,
  isWithinSourceBounds,
  normalizePoint,
  normalizePoints,
} from '../normalize';

const BOUNDS = { width: 100, height: 200 };

describe('normalizePoint', () => {
  it('maps source coordinates into the 0..1 space', () => {
    expect(normalizePoint(0, 0, BOUNDS)).toEqual({ x: 0, y: 0 });
    expect(normalizePoint(100, 200, BOUNDS)).toEqual({ x: 1, y: 1 });
    expect(normalizePoint(50, 100, BOUNDS)).toEqual({ x: 0.5, y: 0.5 });
    expect(normalizePoint(25, 150, BOUNDS)).toEqual({ x: 0.25, y: 0.75 });
  });

  it('clamps out-of-bounds points by default', () => {
    expect(normalizePoint(-10, 400, BOUNDS)).toEqual({ x: 0, y: 1 });
    expect(normalizePoint(500, -50, BOUNDS)).toEqual({ x: 1, y: 0 });
  });

  it('throws on out-of-bounds points when clamp is disabled', () => {
    expect(() => normalizePoint(-1, 50, BOUNDS, { clamp: false })).toThrow(
      InvalidSourcePointError,
    );
    expect(() => normalizePoint(50, 250, BOUNDS, { clamp: false })).toThrow(
      InvalidSourcePointError,
    );
    expect(normalizePoint(50, 100, BOUNDS, { clamp: false })).toEqual({ x: 0.5, y: 0.5 });
  });

  it('rejects non-positive or non-finite bounds', () => {
    expect(() => normalizePoint(1, 1, { width: 0, height: 10 })).toThrow(
      InvalidCoordinateBoundsError,
    );
    expect(() => normalizePoint(1, 1, { width: 10, height: -5 })).toThrow(
      InvalidCoordinateBoundsError,
    );
    expect(() => normalizePoint(1, 1, { width: Number.NaN, height: 10 })).toThrow(
      InvalidCoordinateBoundsError,
    );
  });

  it('rejects non-finite source points', () => {
    expect(() => normalizePoint(Number.NaN, 1, BOUNDS)).toThrow(InvalidSourcePointError);
    expect(() => normalizePoint(1, Number.POSITIVE_INFINITY, BOUNDS)).toThrow(
      InvalidSourcePointError,
    );
  });
});

describe('normalizePoints', () => {
  it('converts every point in the sequence', () => {
    const result = normalizePoints(
      [
        { x: 0, y: 0 },
        { x: 100, y: 200 },
        { x: 50, y: 100 },
      ],
      BOUNDS,
    );
    expect(result).toEqual([
      { x: 0, y: 0 },
      { x: 1, y: 1 },
      { x: 0.5, y: 0.5 },
    ]);
  });

  it('returns an empty array for empty input', () => {
    expect(normalizePoints([], BOUNDS)).toEqual([]);
  });
});

describe('isNormalizedPoint', () => {
  it('accepts finite points inside [0,1]', () => {
    expect(isNormalizedPoint({ x: 0, y: 1 })).toBe(true);
    expect(isNormalizedPoint({ x: 0.42, y: 0.58 })).toBe(true);
  });

  it('rejects out-of-range, non-finite and malformed values', () => {
    expect(isNormalizedPoint({ x: -0.01, y: 0.5 })).toBe(false);
    expect(isNormalizedPoint({ x: 0.5, y: 1.01 })).toBe(false);
    expect(isNormalizedPoint({ x: Number.NaN, y: 0 })).toBe(false);
    expect(isNormalizedPoint({ x: '0', y: 0 })).toBe(false);
    expect(isNormalizedPoint(null)).toBe(false);
    expect(isNormalizedPoint(undefined)).toBe(false);
  });
});

describe('isWithinSourceBounds', () => {
  it('accepts points inside and on the bounds', () => {
    expect(isWithinSourceBounds({ x: 50, y: 100 }, BOUNDS)).toBe(true);
    expect(isWithinSourceBounds({ x: 0, y: 0 }, BOUNDS)).toBe(true);
    expect(isWithinSourceBounds({ x: 100, y: 200 }, BOUNDS)).toBe(true);
  });

  it('rejects points outside the bounds', () => {
    expect(isWithinSourceBounds({ x: 101, y: 100 }, BOUNDS)).toBe(false);
    expect(isWithinSourceBounds({ x: 50, y: -1 }, BOUNDS)).toBe(false);
    expect(isWithinSourceBounds({ x: Number.NaN, y: 0 }, BOUNDS)).toBe(false);
  });
});
