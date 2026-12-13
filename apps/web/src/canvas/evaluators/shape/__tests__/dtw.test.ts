/**
 * Unit tests for DTW with known inputs.
 */

import { describe, expect, it } from 'vitest';
import type { NormalizedPoint } from '@kanjihanzi/shared';
import { dtw, dtwDistance, euclideanDistance } from '../dtw';

const p = (x: number, y: number): NormalizedPoint => ({ x, y });

describe('euclideanDistance', () => {
  it('returns 0 for identical points', () => {
    expect(euclideanDistance(p(0.5, 0.5), p(0.5, 0.5))).toBe(0);
  });

  it('returns sqrt(2) for diagonal of unit square', () => {
    expect(euclideanDistance(p(0, 0), p(1, 1))).toBeCloseTo(Math.SQRT2, 10);
  });

  it('returns 1 for horizontal unit step', () => {
    expect(euclideanDistance(p(0, 0), p(1, 0))).toBeCloseTo(1, 10);
  });
});

describe('dtw', () => {
  it('returns zero cost for identical sequences', () => {
    const seq = [p(0, 0), p(0.5, 0.5), p(1, 1)];
    const result = dtw(seq, seq);
    expect(result.totalCost).toBeCloseTo(0, 10);
    expect(result.averageCost).toBeCloseTo(0, 10);
    expect(result.normalizedCost).toBeCloseTo(0, 10);
    expect(result.pathLength).toBe(seq.length);
  });

  it('returns zeros for empty sequences', () => {
    const seq = [p(0, 0)];
    expect(dtw([], []).totalCost).toBe(0);
    expect(dtw(seq, []).totalCost).toBe(0);
    expect(dtw([], seq).totalCost).toBe(0);
    expect(dtw([], []).pathLength).toBe(0);
  });

  it('computes known cost for single-point sequences', () => {
    // Single points (0,0) and (1,1): cost = sqrt(2).
    const result = dtw([p(0, 0)], [p(1, 1)]);
    expect(result.totalCost).toBeCloseTo(Math.SQRT2, 10);
    expect(result.pathLength).toBe(1);
  });

  it('computes known cost for one-vs-two points', () => {
    // A = [(0,0)], B = [(0,0), (1,0)].
    // Optimal path matches (0,0)-(0,0) then (0,0)-(1,0): cost = 0 + 1 = 1.
    const result = dtw([p(0, 0)], [p(0, 0), p(1, 0)]);
    expect(result.totalCost).toBeCloseTo(1, 10);
    expect(result.pathLength).toBe(2);
  });

  it('computes known cost for 3x3 diagonal-ish example', () => {
    // Hand-computed:
    // seq1 = [(0,0), (1,0), (2,0)]
    // seq2 = [(0,0), (1,1), (2,0)]
    // DTW total cost = 1, path length = 3.
    const seq1 = [p(0, 0), p(1, 0), p(2, 0)];
    const seq2 = [p(0, 0), p(1, 1), p(2, 0)];
    const result = dtw(seq1, seq2);
    expect(result.totalCost).toBeCloseTo(1, 10);
    expect(result.pathLength).toBe(3);
    expect(result.averageCost).toBeCloseTo(1 / 3, 10);
  });

  it('is symmetric for total cost on this example', () => {
    const seq1 = [p(0, 0), p(1, 0), p(2, 0)];
    const seq2 = [p(0, 0), p(1, 1), p(2, 0)];
    const forward = dtw(seq1, seq2);
    const backward = dtw(seq2, seq1);
    expect(forward.totalCost).toBeCloseTo(backward.totalCost, 10);
  });

  it('handles different-length sequences', () => {
    const a = [p(0, 0), p(1, 0), p(2, 0), p(3, 0)];
    const b = [p(0, 0), p(1.5, 0), p(3, 0)];
    const result = dtw(a, b);
    expect(result.totalCost).toBeGreaterThan(0);
    expect(result.pathLength).toBeGreaterThanOrEqual(Math.max(a.length, b.length));
    // Optimal alignment: (0,0)-(0,0)=0, (1,0)-(1.5,0)=0.5, (2,0)-(1.5,0)=0.5, (3,0)-(3,0)=0 → 1.0
    expect(result.totalCost).toBeCloseTo(1.0, 10);
  });

  it('normalizes cost into [0, 1]', () => {
    const far = dtw([p(0, 0)], [p(1, 1)]);
    expect(far.normalizedCost).toBeCloseTo(1, 10); // sqrt(2)/sqrt(2) = 1

    const near = dtw([p(0, 0)], [p(0.5, 0)]);
    // averageCost = 0.5, normalized = 0.5 / sqrt(2) ≈ 0.3536
    expect(near.normalizedCost).toBeCloseTo(0.5 / Math.SQRT2, 10);
  });
});

describe('dtwDistance', () => {
  it('returns only the total cost', () => {
    const seq = [p(0, 0), p(1, 0)];
    expect(dtwDistance(seq, seq)).toBeCloseTo(0, 10);
    expect(dtwDistance([p(0, 0)], [p(1, 0)])).toBeCloseTo(1, 10);
  });
});
