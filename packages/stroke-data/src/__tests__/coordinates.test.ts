import { describe, it, expect } from 'vitest';
import { normalizeCoordinates } from '../import/normalize/coordinates';

describe('normalizeCoordinates', () => {
  it('normalizes points from arbitrary scale to 0..1', () => {
    const result = normalizeCoordinates(
      [
        { x: 10, y: 20 },
        { x: 90, y: 20 },
      ],
      { width: 109, height: 109 },
    );
    expect(result[0]!.x).toBeCloseTo(10 / 109);
    expect(result[0]!.y).toBeCloseTo(20 / 109);
  });

  it('keeps already-normalized points', () => {
    const result = normalizeCoordinates(
      [
        { x: 0, y: 0 },
        { x: 1, y: 1 },
      ],
      { width: 1, height: 1 },
    );
    expect(result[0]!.x).toBeCloseTo(0);
    expect(result[1]!.x).toBeCloseTo(1);
  });

  it('handles zero-width gracefully', () => {
    const result = normalizeCoordinates([{ x: 5, y: 5 }], { width: 0, height: 109 });
    expect(result[0]!.x).toBe(0);
  });

  it('handles zero-height gracefully', () => {
    const result = normalizeCoordinates([{ x: 5, y: 5 }], { width: 109, height: 0 });
    expect(result[0]!.y).toBe(0);
  });
});
