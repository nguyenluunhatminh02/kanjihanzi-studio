/**
 * Geometry module types (PRD sections 16.5, 17.5-17.6).
 *
 * TODO: `@kanjihanzi/shared` is not yet linked into node_modules (the
 * workspace lockfile predates packages/shared). Once `npm install` re-links
 * the workspace, these re-exports resolve directly against the shared
 * package; geometry code keeps a single import surface either way.
 */
import type { NormalizedPoint, PointerSample } from '../../domain/stroke';

export type { NormalizedPoint, PointerSample };

/** Axis-aligned bounding box in the same coordinate space as its input points. */
export interface BoundingBox {
  minX: number;
  minY: number;
  maxX: number;
  maxY: number;
  width: number;
  height: number;
}

/** Tuning options for cleanStroke (PRD section 17.5). */
export interface CleanStrokeOptions {
  /**
   * Minimum distance between retained consecutive points, in normalized
   * units. Points closer than this are dropped unless they form a corner.
   * Default: 0.005.
   */
  minDistance?: number;
  /**
   * Turn angle in degrees above which a vertex is preserved as a meaningful
   * corner even when it sits closer than `minDistance` to the previously
   * kept point. Default: 30.
   */
  cornerAngleDeg?: number;
}

/** Tuning options for resampleStroke (PRD section 17.6). */
export interface ResampleStrokeOptions {
  /**
   * Target number of points per stroke. Rounded to the nearest integer and
   * clamped to [32, 64] — the PRD tuning range. Default: 48.
   */
  pointCount?: number;
}
