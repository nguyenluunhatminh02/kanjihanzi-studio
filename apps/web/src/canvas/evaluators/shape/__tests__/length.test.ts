/**
 * Unit tests for path length and length ratio with known inputs.
 */

import { describe, expect, it } from 'vitest';
import type { NormalizedPoint } from '@kanjihanzi/shared';
import { compareLength, pathLength } from '../length';

const p = (x: number, y: number): NormalizedPoint => ({ x, y });

describe('pathLength', () => {
  it('returns 0 for fewer than 2 points', () => {
    expect(pathLength([])).toBe(0);
    expect(pathLength([p(0, 0)])).toBe(0);
  });

  it('computes known length for a straight horizontal line', () => {
    // From (0,0) to (1,0): length 1.
    expect(pathLength([p(0, 0), p(1, 0)])).toBeCloseTo(1, 10);
  });

  it('computes known length for a diagonal', () => {
    // From (0,0) to (1,1): length sqrt(2).
    expect(pathLength([p(0, 0), p(1, 1)])).toBeCloseTo(Math.SQRT2, 10);
  });

  it('sums segments of a polyline', () => {
    // (0,0) -> (1,0) -> (1,1): 1 + 1 = 2.
    expect(pathLength([p(0, 0), p(1, 0), p(1, 1)])).toBeCloseTo(2, 10);
  });

  it('is order-dependent (reversal keeps length)', () => {
    const forward = [p(0, 0), p(1, 0), p(1, 1)];
    const reversed = [p(1, 1), p(1, 0), p(0, 0)];
    expect(pathLength(forward)).toBeCloseTo(pathLength(reversed), 10);
  });
});

describe('compareLength', () => {
  it('returns ratio 1 and similarity 1 for equal lengths', () => {
    const a = [p(0, 0), p(1, 0)];
    const b = [p(0, 0.5), p(1, 0.5)];
    const result = compareLength(a, b);
    expect(result.lengthRatio).toBeCloseTo(1, 10);
    expect(result.lengthSimilarity).toBeCloseTo(1, 10);
    expect(result.userLength).toBeCloseTo(1, 10);
    expect(result.referenceLength).toBeCloseTo(1, 10);
  });

  it('returns ratio 2 when user stroke is twice as long', () => {
    const user = [p(0, 0), p(2, 0)]; // length 2
    const ref = [p(0, 0), p(1, 0)]; // length 1
    const result = compareLength(user, ref);
    expect(result.lengthRatio).toBeCloseTo(2, 10);
    // Symmetric similarity: min(2, 1/2) = 0.5
    expect(result.lengthSimilarity).toBeCloseTo(0.5, 10);
  });

  it('returns ratio 0.5 when user stroke is half as long', () => {
    const user = [p(0, 0), p(0.5, 0)]; // length 0.5
    const ref = [p(0, 0), p(1, 0)]; // length 1
    const result = compareLength(user, ref);
    expect(result.lengthRatio).toBeCloseTo(0.5, 10);
    expect(result.lengthSimilarity).toBeCloseTo(0.5, 10);
  });

  it('returns ratio 0 and similarity 0 when user stroke is empty but reference is not', () => {
    const user: NormalizedPoint[] = [p(0, 0)]; // zero length
    const ref = [p(0, 0), p(1, 0)];
    const result = compareLength(user, ref);
    expect(result.lengthRatio).toBeCloseTo(0, 10);
    expect(result.lengthSimilarity).toBe(0);
  });

  it('returns ratio 1 when both strokes are empty', () => {
    const result = compareLength([p(0, 0)], [p(0.5, 0.5)]);
    // Both have zero path length (<2 points).
    expect(result.lengthRatio).toBe(1);
    expect(result.lengthSimilarity).toBe(1);
  });

  it('is symmetric for similarity under reciprocal ratios', () => {
    const short = [p(0, 0), p(0.5, 0)];
    const long = [p(0, 0), p(1, 0)];

    const a = compareLength(short, long);
    const b = compareLength(long, short);

    expect(a.lengthRatio * b.lengthRatio).toBeCloseTo(1, 10);
    expect(a.lengthSimilarity).toBeCloseTo(b.lengthSimilarity, 10);
  });
});
