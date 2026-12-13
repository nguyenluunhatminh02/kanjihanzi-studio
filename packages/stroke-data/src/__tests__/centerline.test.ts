import { describe, expect, it } from 'vitest';

import {
  buildReferenceStrokeFromCenterline,
  buildReferenceStrokeFromOutline,
  deriveCenterlineFromOutline,
} from '../centerline';
import { CenterlineDerivationError } from '../errors';

const BOUNDS = { width: 100, height: 100 };

describe('deriveCenterlineFromOutline', () => {
  it('normalizes a straight outline into the 0..1 space', () => {
    const centerline = deriveCenterlineFromOutline('M0 0 L100 100', BOUNDS);
    expect(centerline).toEqual([
      { x: 0, y: 0 },
      { x: 1, y: 1 },
    ]);
  });

  it('samples curved outlines into multiple points', () => {
    const centerline = deriveCenterlineFromOutline('M0 0 C0 100 100 100 100 0', BOUNDS, {
      samplesPerCurve: 8,
    });
    expect(centerline.length).toBe(9);
    expect(centerline[0]).toEqual({ x: 0, y: 0 });
    expect(centerline[centerline.length - 1]).toEqual({ x: 1, y: 0 });
    for (const point of centerline) {
      expect(point.x).toBeGreaterThanOrEqual(0);
      expect(point.x).toBeLessThanOrEqual(1);
      expect(point.y).toBeGreaterThanOrEqual(0);
      expect(point.y).toBeLessThanOrEqual(1);
    }
  });

  it('rejects empty outline paths', () => {
    expect(() => deriveCenterlineFromOutline('', BOUNDS)).toThrow(CenterlineDerivationError);
    expect(() => deriveCenterlineFromOutline('   ', BOUNDS)).toThrow(CenterlineDerivationError);
  });

  it('rejects outlines that collapse to fewer than two points', () => {
    expect(() => deriveCenterlineFromOutline('M50 50', BOUNDS)).toThrow(
      CenterlineDerivationError,
    );
  });

  it('propagates path parse errors', () => {
    expect(() => deriveCenterlineFromOutline('M0 0 L', BOUNDS)).toThrow('Expected a number');
  });

  it('decimates to maxPoints while keeping endpoints', () => {
    const centerline = deriveCenterlineFromOutline('M0 0 C0 100 100 100 100 0', BOUNDS, {
      samplesPerCurve: 32,
      maxPoints: 10,
    });
    expect(centerline.length).toBeLessThanOrEqual(10);
    expect(centerline[0]).toEqual({ x: 0, y: 0 });
    expect(centerline[centerline.length - 1]).toEqual({ x: 1, y: 0 });
  });
});

describe('buildReferenceStrokeFromOutline', () => {
  it('derives anchors from the sampled polyline and never marks direction verified', () => {
    const stroke = buildReferenceStrokeFromOutline({
      index: 2,
      outlinePath: 'M0 0 L100 0 L100 100',
      bounds: BOUNDS,
    });

    expect(stroke.index).toBe(2);
    expect(stroke.outlinePath).toBe('M0 0 L100 0 L100 100');
    expect(stroke.directionVerified).toBe(false);
    expect(stroke.qualityStatus).toBe('UNVERIFIED');
    expect(stroke.startAnchor).toEqual(stroke.centerline[0]);
    expect(stroke.endAnchor).toEqual(stroke.centerline[stroke.centerline.length - 1]);
    expect(stroke.centerline.length).toBeGreaterThanOrEqual(2);
  });

  it('keeps an explicit quality status when supplied', () => {
    const stroke = buildReferenceStrokeFromOutline({
      index: 0,
      outlinePath: 'M0 0 L100 100',
      bounds: BOUNDS,
      qualityStatus: 'REVIEWED',
    });
    expect(stroke.qualityStatus).toBe('REVIEWED');
    expect(stroke.directionVerified).toBe(false);
  });
});

describe('buildReferenceStrokeFromCenterline', () => {
  it('normalizes explicit source points and defaults to unverified direction', () => {
    const stroke = buildReferenceStrokeFromCenterline({
      index: 0,
      centerline: [
        { x: 0, y: 0 },
        { x: 50, y: 50 },
        { x: 100, y: 100 },
      ],
      bounds: BOUNDS,
    });

    expect(stroke.centerline).toEqual([
      { x: 0, y: 0 },
      { x: 0.5, y: 0.5 },
      { x: 1, y: 1 },
    ]);
    expect(stroke.startAnchor).toEqual({ x: 0, y: 0 });
    expect(stroke.endAnchor).toEqual({ x: 1, y: 1 });
    expect(stroke.directionVerified).toBe(false);
    expect(stroke.qualityStatus).toBe('UNVERIFIED');
    expect(stroke.outlinePath).toBeUndefined();
  });

  it('honors an explicit direction verification flag', () => {
    const stroke = buildReferenceStrokeFromCenterline({
      index: 1,
      centerline: [
        { x: 0, y: 0 },
        { x: 100, y: 100 },
      ],
      bounds: BOUNDS,
      directionVerified: true,
      outlinePath: 'M0 0 L100 100',
    });
    expect(stroke.directionVerified).toBe(true);
    expect(stroke.qualityStatus).toBe('REVIEWED');
    expect(stroke.outlinePath).toBe('M0 0 L100 100');
  });

  it('rejects degenerate centerlines', () => {
    expect(() =>
      buildReferenceStrokeFromCenterline({
        index: 0,
        centerline: [{ x: 10, y: 10 }],
        bounds: BOUNDS,
      }),
    ).toThrow(CenterlineDerivationError);
  });

  it('collapses duplicate points before rejecting degenerate input', () => {
    expect(() =>
      buildReferenceStrokeFromCenterline({
        index: 0,
        centerline: [
          { x: 10, y: 10 },
          { x: 10, y: 10 },
        ],
        bounds: BOUNDS,
      }),
    ).toThrow(CenterlineDerivationError);
  });
});
