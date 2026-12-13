/**
 * Unit tests for discrete Frechet distance with known inputs.
 */

import { describe, expect, it } from 'vitest';
import type { NormalizedPoint } from '@kanjihanzi/shared';
import { discreteFrechet, discreteFrechetDistance } from '../frechet';

const p = (x: number, y: number): NormalizedPoint => ({ x, y });

describe('discreteFrechet', () => {
  it('returns 0 for identical sequences', () => {
    const seq = [p(0, 0), p(0.5, 0.5), p(1, 1)];
    const result = discreteFrechet(seq, seq);
    expect(result.distance).toBeCloseTo(0, 10);
    expect(result.normalizedDistance).toBeCloseTo(0, 10);
  });

  it('returns zeros for empty sequences', () => {
    const seq = [p(0, 0)];
    expect(discreteFrechet([], []).distance).toBe(0);
    expect(discreteFrechet(seq, []).distance).toBe(0);
    expect(discreteFrechet([], seq).distance).toBe(0);
  });

  it('computes known distance for single points', () => {
    // (0,0) vs (1,1): leash must be sqrt(2).
    const result = discreteFrechet([p(0, 0)], [p(1, 1)]);
    expect(result.distance).toBeCloseTo(Math.SQRT2, 10);
    expect(result.normalizedDistance).toBeCloseTo(1, 10);
    expect(result.pathLength).toBe(1);
  });

  it('computes known distance for one-vs-two points', () => {
    // A = [(0,0)], B = [(0,0), (1,0)].
    // Coupling: match (0,0)-(0,0) [d=0], then (0,0)-(1,0) [d=1] → max = 1.
    const result = discreteFrechet([p(0, 0)], [p(0, 0), p(1, 0)]);
    expect(result.distance).toBeCloseTo(1, 10);
  });

  it('computes known distance for the 3-point detour example', () => {
    // Hand-computed:
    // seq1 = [(0,0), (1,0), (2,0)]
    // seq2 = [(0,0), (1,1), (2,0)]
    // Discrete Frechet distance = 1.
    const seq1 = [p(0, 0), p(1, 0), p(2, 0)];
    const seq2 = [p(0, 0), p(1, 1), p(2, 0)];
    const result = discreteFrechet(seq1, seq2);
    expect(result.distance).toBeCloseTo(1, 10);
    expect(result.normalizedDistance).toBeCloseTo(1 / Math.SQRT2, 10);
  });

  it('is symmetric', () => {
    const seq1 = [p(0, 0), p(1, 0), p(2, 0)];
    const seq2 = [p(0, 0), p(1, 1), p(2, 0)];
    const forward = discreteFrechet(seq1, seq2);
    const backward = discreteFrechet(seq2, seq1);
    expect(forward.distance).toBeCloseTo(backward.distance, 10);
  });

  it('returns larger distance for more divergent shapes', () => {
    const base = [p(0, 0), p(1, 0), p(2, 0)];
    const close = [p(0, 0), p(1, 0.1), p(2, 0)];
    const far = [p(0, 0), p(1, 1), p(2, 0)];

    const dClose = discreteFrechet(base, close).distance;
    const dFar = discreteFrechet(base, far).distance;
    expect(dFar).toBeGreaterThan(dClose);
  });

  it('handles different-length sequences', () => {
    const a = [p(0, 0), p(1, 0), p(2, 0)];
    const b = [p(0, 0), p(2, 0)];
    // Coupling must stretch: max distance along any coupling.
    // Optimal: (0,0)-(0,0)=0, (1,0)-(0,0 or 2,0)... best max = 1 (match (1,0) to either endpoint? no:
    // path: (0,0)-(0,0), (1,0)-(2,0) [d=1], (2,0)-(2,0) → max = 1.
    const result = discreteFrechet(a, b);
    expect(result.distance).toBeCloseTo(1, 10);
  });
});

describe('discreteFrechetDistance', () => {
  it('returns only the distance', () => {
    const seq = [p(0, 0), p(1, 0)];
    expect(discreteFrechetDistance(seq, seq)).toBeCloseTo(0, 10);
    expect(discreteFrechetDistance([p(0, 0)], [p(1, 0)])).toBeCloseTo(1, 10);
  });
});
