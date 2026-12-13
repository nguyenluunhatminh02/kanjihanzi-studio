/**
 * Test helpers for validator tests.
 */

import type { NormalizedPoint, ReferenceStroke, UserStroke } from '@kanjihanzi/shared';

/**
 * Create a simple UserStroke for testing.
 */
export function createUserStroke(
  id: string,
  points: Array<{ x: number; y: number }>,
  startedAt: number = 0,
): UserStroke {
  return {
    id,
    points: points.map((p, i) => ({
      x: p.x,
      y: p.y,
      timestamp: startedAt + i * 10,
    })),
    startedAt,
    endedAt: startedAt + points.length * 10,
  };
}

/**
 * Create a ReferenceStroke for testing.
 */
export function createReferenceStroke(
  index: number,
  centerline: Array<{ x: number; y: number }>,
  options: {
    startAnchor?: { x: number; y: number };
    endAnchor?: { x: number; y: number };
    directionVerified?: boolean;
  } = {},
): ReferenceStroke {
  const normalizedCenterline: NormalizedPoint[] = centerline.map((p) => ({
    x: p.x,
    y: p.y,
  }));

  return {
    index,
    centerline: normalizedCenterline,
    startAnchor: options.startAnchor
      ? { x: options.startAnchor.x, y: options.startAnchor.y }
      : (normalizedCenterline[0] ?? { x: 0, y: 0 }),
    endAnchor: options.endAnchor
      ? { x: options.endAnchor.x, y: options.endAnchor.y }
      : (normalizedCenterline[normalizedCenterline.length - 1] ?? { x: 0, y: 0 }),
    directionVerified: options.directionVerified ?? true,
    qualityStatus: 'VERIFIED',
  };
}

/**
 * Create a horizontal stroke from left to right.
 */
export function createHorizontalStroke(
  id: string,
  y: number = 0.5,
  startX: number = 0.2,
  endX: number = 0.8,
  pointCount: number = 10,
): UserStroke {
  const points = [];
  for (let i = 0; i < pointCount; i++) {
    const t = i / (pointCount - 1);
    points.push({
      x: startX + t * (endX - startX),
      y,
    });
  }
  return createUserStroke(id, points);
}

/**
 * Create a vertical stroke from top to bottom.
 */
export function createVerticalStroke(
  id: string,
  x: number = 0.5,
  startY: number = 0.2,
  endY: number = 0.8,
  pointCount: number = 10,
): UserStroke {
  const points = [];
  for (let i = 0; i < pointCount; i++) {
    const t = i / (pointCount - 1);
    points.push({
      x,
      y: startY + t * (endY - startY),
    });
  }
  return createUserStroke(id, points);
}
