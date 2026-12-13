/**
 * Source-to-normalized coordinate conversion (PRD section 16.5).
 *
 * Source datasets declare their own pixel coordinate system; every asset must
 * convert to the shared 0..1 space through this tested adapter before it can
 * be stored as internal stroke data.
 */

import { InvalidCoordinateBoundsError, InvalidSourcePointError } from './errors';
import type { NormalizedPoint, StrokeCoordinateSystem } from './format';

/** A point in the source dataset's declared coordinate space. */
export interface SourcePoint {
  x: number;
  y: number;
}

export interface NormalizeOptions {
  /**
   * When true (default), values outside the declared bounds are clamped to
   * [0, 1]. When false, out-of-bounds values raise `InvalidSourcePointError`
   * so importers can flag bad source data instead of hiding it.
   */
  clamp?: boolean;
}

/** Tolerance used when deciding whether a point lies exactly on a bound. */
const BOUNDS_EPSILON = 1e-9;

function assertBounds(bounds: StrokeCoordinateSystem): void {
  const { width, height } = bounds;
  if (
    typeof width !== 'number' ||
    typeof height !== 'number' ||
    !Number.isFinite(width) ||
    !Number.isFinite(height) ||
    width <= 0 ||
    height <= 0
  ) {
    throw new InvalidCoordinateBoundsError(
      `Coordinate bounds must be finite and positive, got width=${String(width)}, height=${String(height)}`,
    );
  }
}

/**
 * Convert one source point into the normalized 0..1 space.
 *
 * @throws InvalidCoordinateBoundsError when bounds are non-positive or non-finite.
 * @throws InvalidSourcePointError when the point is non-finite, or when
 *   `clamp` is false and the point falls outside the declared bounds.
 */
export function normalizePoint(
  x: number,
  y: number,
  bounds: StrokeCoordinateSystem,
  options: NormalizeOptions = {},
): NormalizedPoint {
  assertBounds(bounds);

  if (
    typeof x !== 'number' ||
    typeof y !== 'number' ||
    !Number.isFinite(x) ||
    !Number.isFinite(y)
  ) {
    throw new InvalidSourcePointError(
      `Source point must be finite, got x=${String(x)}, y=${String(y)}`,
    );
  }

  const nx = x / bounds.width;
  const ny = y / bounds.height;
  const clamp = options.clamp ?? true;

  if (
    !clamp &&
    (nx < -BOUNDS_EPSILON ||
      nx > 1 + BOUNDS_EPSILON ||
      ny < -BOUNDS_EPSILON ||
      ny > 1 + BOUNDS_EPSILON)
  ) {
    throw new InvalidSourcePointError(
      `Source point (${x}, ${y}) lies outside declared bounds ${bounds.width}x${bounds.height}`,
    );
  }

  return {
    x: Math.min(1, Math.max(0, nx)),
    y: Math.min(1, Math.max(0, ny)),
  };
}

/** Convert a sequence of source points into normalized points. */
export function normalizePoints(
  points: readonly SourcePoint[],
  bounds: StrokeCoordinateSystem,
  options: NormalizeOptions = {},
): NormalizedPoint[] {
  return points.map((point) => normalizePoint(point.x, point.y, bounds, options));
}

/** Type guard: value is a finite point inside the normalized 0..1 space. */
export function isNormalizedPoint(value: unknown): value is NormalizedPoint {
  if (value === null || typeof value !== 'object') {
    return false;
  }
  const { x, y } = value as { x?: unknown; y?: unknown };
  return (
    typeof x === 'number' &&
    typeof y === 'number' &&
    Number.isFinite(x) &&
    Number.isFinite(y) &&
    x >= 0 &&
    x <= 1 &&
    y >= 0 &&
    y <= 1
  );
}

/** Whether a source point lies within (or exactly on) the declared bounds. */
export function isWithinSourceBounds(
  point: SourcePoint,
  bounds: StrokeCoordinateSystem,
): boolean {
  return (
    Number.isFinite(point.x) &&
    Number.isFinite(point.y) &&
    point.x >= -BOUNDS_EPSILON &&
    point.x <= bounds.width + BOUNDS_EPSILON &&
    point.y >= -BOUNDS_EPSILON &&
    point.y <= bounds.height + BOUNDS_EPSILON
  );
}
