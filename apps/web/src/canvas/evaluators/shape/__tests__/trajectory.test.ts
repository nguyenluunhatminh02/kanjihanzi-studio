/**
 * Unit tests for trajectory similarity with known inputs.
 */

import { describe, expect, it } from 'vitest';
import type { NormalizedPoint } from '@kanjihanzi/shared';
import { trajectorySimilarity } from '../trajectory';

const p = (x: number, y: number): NormalizedPoint => ({ x, y });

describe('trajectorySimilarity', () => {
  it('returns similarity 1 for identical sequences', () => {
    const seq = [p(0, 0), p(0.5, 0.5), p(1, 1)];
    const result = trajectorySimilarity(seq, seq);
    expect(result.similarity).toBeCloseTo(1, 10);
    expect(result.blendedDistance).toBeCloseTo(0, 10);
    expect(result.normalizedDtw).toBeCloseTo(0, 10);
    expect(result.normalizedFrechet).toBeCloseTo(0, 10);
  });

  it('returns similarity 0 for empty sequences', () => {
    const seq = [p(0, 0)];
    expect(trajectorySimilarity([], []).similarity).toBe(0);
    expect(trajectorySimilarity(seq, []).similarity).toBe(0);
    expect(trajectorySimilarity([], seq).similarity).toBe(0);
  });

  it('returns similarity 0 for maximally distant single points', () => {
    // Opposite corners of the unit square: both DTW and Frechet normalize to 1.
    const result = trajectorySimilarity([p(0, 0)], [p(1, 1)]);
    expect(result.similarity).toBeCloseTo(0, 10);
    expect(result.blendedDistance).toBeCloseTo(1, 10);
  });

  it('returns intermediate similarity for a small offset', () => {
    // Two nearly identical horizontal strokes, offset by 0.1 in y.
    const a = [p(0, 0.5), p(0.5, 0.5), p(1, 0.5)];
    const b = [p(0, 0.6), p(0.5, 0.6), p(1, 0.6)];
    const result = trajectorySimilarity(a, b);
    expect(result.similarity).toBeGreaterThan(0.5);
    expect(result.similarity).toBeLessThan(1);
  });

  it('scores reversed order lower than matching order', () => {
    const forward = [p(0, 0), p(0.5, 0), p(1, 0)];
    const reversed = [p(1, 0), p(0.5, 0), p(0, 0)];

    const sameOrder = trajectorySimilarity(forward, forward);
    const flippedOrder = trajectorySimilarity(forward, reversed);

    expect(sameOrder.similarity).toBeCloseTo(1, 10);
    expect(flippedOrder.similarity).toBeLessThan(sameOrder.similarity);
    // Hand-computed for reversed 3-point line:
    // normalizedDtw ≈ (2/3)/sqrt(2) ≈ 0.4714, normalizedFrechet = 1/sqrt(2) ≈ 0.7071
    // blended ≈ 0.5*0.4714 + 0.5*0.7071 ≈ 0.5892, similarity ≈ 0.4108
    expect(flippedOrder.similarity).toBeCloseTo(1 - 0.5 * (2 / 3 / Math.SQRT2 + 1 / Math.SQRT2), 4);
  });

  it('respects custom DTW/Frechet weights', () => {
    const forward = [p(0, 0), p(0.5, 0), p(1, 0)];
    const reversed = [p(1, 0), p(0.5, 0), p(0, 0)];

    const dtwOnly = trajectorySimilarity(forward, reversed, {
      dtwWeight: 1,
      frechetWeight: 0,
    });
    const frechetOnly = trajectorySimilarity(forward, reversed, {
      dtwWeight: 0,
      frechetWeight: 1,
    });

    // With only DTW: similarity = 1 - (2/3)/sqrt(2)
    expect(dtwOnly.similarity).toBeCloseTo(1 - 2 / 3 / Math.SQRT2, 10);
    // With only Frechet: similarity = 1 - 1/sqrt(2)
    expect(frechetOnly.similarity).toBeCloseTo(1 - 1 / Math.SQRT2, 10);
    expect(frechetOnly.similarity).toBeLessThan(dtwOnly.similarity);
  });

  it('always returns values within [0, 1]', () => {
    const cases: Array<[NormalizedPoint[], NormalizedPoint[]]> = [
      [[p(0, 0)], [p(1, 1)]],
      [
        [p(0, 0), p(1, 1)],
        [p(1, 0), p(0, 1)],
      ],
      [[p(0.2, 0.3)], [p(0.2, 0.3)]],
      [[], [p(0, 0)]],
    ];

    for (const [a, b] of cases) {
      const r = trajectorySimilarity(a, b);
      expect(r.similarity).toBeGreaterThanOrEqual(0);
      expect(r.similarity).toBeLessThanOrEqual(1);
      expect(r.blendedDistance).toBeGreaterThanOrEqual(0);
      expect(r.blendedDistance).toBeLessThanOrEqual(1);
      expect(r.similarity + r.blendedDistance).toBeCloseTo(1, 10);
    }
  });
});
