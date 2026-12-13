import { describe, expect, it } from 'vitest';

import { flattenPathToPolyline, parseSvgPath } from '../svg-path';

describe('parseSvgPath', () => {
  it('parses absolute moveto and lineto', () => {
    expect(parseSvgPath('M0 0 L10 10')).toEqual([
      { type: 'M', x: 0, y: 0 },
      { type: 'L', x: 10, y: 10 },
    ]);
  });

  it('resolves relative commands against the current point', () => {
    expect(parseSvgPath('M10 10 l5 5 h10 v-5')).toEqual([
      { type: 'M', x: 10, y: 10 },
      { type: 'L', x: 15, y: 15 },
      { type: 'H', x: 25 },
      { type: 'V', y: 10 },
    ]);
  });

  it('treats extra coordinate pairs after moveto as linetos', () => {
    expect(parseSvgPath('M0 0 10 10 20 20')).toEqual([
      { type: 'M', x: 0, y: 0 },
      { type: 'L', x: 10, y: 10 },
      { type: 'L', x: 20, y: 20 },
    ]);
  });

  it('parses cubic, smooth cubic, quadratic and smooth quadratic commands', () => {
    expect(parseSvgPath('M0 0 C1 2 3 4 5 6 S7 8 9 10 Q1 1 2 2 T4 4')).toEqual([
      { type: 'M', x: 0, y: 0 },
      { type: 'C', x1: 1, y1: 2, x2: 3, y2: 4, x: 5, y: 6 },
      { type: 'S', x2: 7, y2: 8, x: 9, y: 10 },
      { type: 'Q', x1: 1, y1: 1, x: 2, y: 2 },
      { type: 'T', x: 4, y: 4 },
    ]);
  });

  it('parses arc commands including glued flags', () => {
    expect(parseSvgPath('M100 0 A100 100 0 010 100')).toEqual([
      { type: 'M', x: 100, y: 0 },
      { type: 'A', rx: 100, ry: 100, rotation: 0, largeArc: false, sweep: true, x: 0, y: 100 },
    ]);
  });

  it('supports scientific notation and implicit command repetition', () => {
    expect(parseSvgPath('M1e2 .5 L2e1 2e1 30 30')).toEqual([
      { type: 'M', x: 100, y: 0.5 },
      { type: 'L', x: 20, y: 20 },
      { type: 'L', x: 30, y: 30 },
    ]);
  });

  it('rejects empty and malformed paths', () => {
    expect(() => parseSvgPath('')).toThrow('empty');
    expect(() => parseSvgPath('   ')).toThrow('empty');
    expect(() => parseSvgPath('M10')).toThrow('Expected a number');
    expect(() => parseSvgPath('L10 10')).toThrow('must begin with a moveto');
    expect(() => parseSvgPath('M0 0 X5 5')).toThrow('Expected a path command');
  });

  it('rejects negative arc radii', () => {
    expect(() => parseSvgPath('M0 0 A-1 1 0 0 1 10 10')).toThrow('non-negative');
  });
});

describe('flattenPathToPolyline', () => {
  it('keeps straight segments as their endpoints', () => {
    expect(flattenPathToPolyline(parseSvgPath('M0 0 L10 10'))).toEqual([
      { x: 0, y: 0 },
      { x: 10, y: 10 },
    ]);
  });

  it('samples cubic curves with the requested density', () => {
    const polyline = flattenPathToPolyline(parseSvgPath('M0 0 C0 10 10 10 10 0'), {
      samplesPerCurve: 8,
    });
    expect(polyline.length).toBe(9);
    expect(polyline[0]).toEqual({ x: 0, y: 0 });
    expect(polyline[8]).toEqual({ x: 10, y: 0 });
    // Midpoint of the symmetric curve sits above the chord.
    expect(polyline[4]!.y).toBeGreaterThan(5);
  });

  it('mirrors the control point for smooth cubic continuation', () => {
    const polyline = flattenPathToPolyline(parseSvgPath('M0 0 C0 10 10 10 10 0 S20 -10 20 0'), {
      samplesPerCurve: 4,
    });
    expect(polyline[0]).toEqual({ x: 0, y: 0 });
    expect(polyline[polyline.length - 1]).toEqual({ x: 20, y: 0 });
    // Reflected control point of S is (10, -10): the tail dips below the chord.
    expect(polyline[polyline.length - 2]!.y).toBeLessThan(0);
  });

  it('closes subpaths back to the start point', () => {
    const polyline = flattenPathToPolyline(parseSvgPath('M0 0 H10 V10 Z'));
    expect(polyline).toEqual([
      { x: 0, y: 0 },
      { x: 10, y: 0 },
      { x: 10, y: 10 },
      { x: 0, y: 0 },
    ]);
  });

  it('samples arcs onto the ellipse and lands exactly on the endpoint', () => {
    const polyline = flattenPathToPolyline(parseSvgPath('M100 0 A100 100 0 0 1 0 100'), {
      samplesPerCurve: 16,
    });
    expect(polyline.length).toBeGreaterThanOrEqual(3);
    expect(polyline[0]).toEqual({ x: 100, y: 0 });
    expect(polyline[polyline.length - 1]).toEqual({ x: 0, y: 100 });
    for (const point of polyline) {
      const radius = Math.hypot(point.x, point.y);
      expect(radius).toBeCloseTo(100, 6);
    }
  });

  it('treats zero-radius arcs as straight lines', () => {
    expect(flattenPathToPolyline(parseSvgPath('M0 0 A0 10 0 0 1 10 0'))).toEqual([
      { x: 0, y: 0 },
      { x: 10, y: 0 },
    ]);
  });

  it('drops consecutive duplicate points', () => {
    const polyline = flattenPathToPolyline(parseSvgPath('M5 5 L5 5 L5 5 L10 10'));
    expect(polyline).toEqual([
      { x: 5, y: 5 },
      { x: 10, y: 10 },
    ]);
  });
});
