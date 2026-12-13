/**
 * Centerline derivation from stroke outlines (PRD section 16.8).
 *
 * Some source datasets ship outline paths but no explicit centerlines. The
 * derived trajectory here samples the outline polyline and is always marked
 * `directionVerified: false` with quality `UNVERIFIED` — per the PRD, an
 * unverified approximation must never be presented as authoritative stroke
 * direction. Callers may promote quality only after editorial review.
 */

import { CenterlineDerivationError } from './errors';
import { normalizePoints, type SourcePoint } from './normalize';
import type {
  NormalizedPoint,
  ReferenceStroke,
  StrokeCoordinateSystem,
  StrokeQualityStatus,
} from './format';
import { flattenPathToPolyline, parseSvgPath, type FlattenPathOptions } from './svg-path';

/** Consecutive points closer than this (normalized space) are duplicates. */
const DEDUPE_EPSILON = 1e-9;

export interface DeriveCenterlineOptions extends FlattenPathOptions {
  /**
   * Optional upper bound on centerline length. When exceeded, points are
   * uniformly decimated (first and last points always kept).
   */
  maxPoints?: number;
}

function dedupe(points: readonly NormalizedPoint[]): NormalizedPoint[] {
  const result: NormalizedPoint[] = [];
  for (const point of points) {
    const last = result[result.length - 1];
    if (
      last &&
      Math.abs(last.x - point.x) < DEDUPE_EPSILON &&
      Math.abs(last.y - point.y) < DEDUPE_EPSILON
    ) {
      continue;
    }
    result.push(point);
  }
  return result;
}

function decimate(points: NormalizedPoint[], maxPoints: number): NormalizedPoint[] {
  if (points.length <= maxPoints) {
    return points;
  }
  if (maxPoints < 2) {
    return [points[0]!, points[points.length - 1]!];
  }
  const result: NormalizedPoint[] = [];
  const step = (points.length - 1) / (maxPoints - 1);
  for (let i = 0; i < maxPoints; i += 1) {
    result.push(points[Math.round(i * step)]!);
  }
  // Guard against rounding collapsing the final sample.
  result[result.length - 1] = points[points.length - 1]!;
  return dedupe(result);
}

/**
 * Derive a normalized centerline by sampling an outline SVG path.
 *
 * @param outlinePath - SVG path string in the source coordinate space.
 * @param bounds - Declared source coordinate system used for normalization.
 * @throws CenterlineDerivationError when the path yields fewer than two points.
 */
export function deriveCenterlineFromOutline(
  outlinePath: string,
  bounds: StrokeCoordinateSystem,
  options: DeriveCenterlineOptions = {},
): NormalizedPoint[] {
  if (typeof outlinePath !== 'string' || outlinePath.trim() === '') {
    throw new CenterlineDerivationError('Outline path must be a non-empty string');
  }

  const commands = parseSvgPath(outlinePath);
  const polyline: SourcePoint[] = flattenPathToPolyline(commands, options);
  const normalized = dedupe(normalizePoints(polyline, bounds));

  if (normalized.length < 2) {
    throw new CenterlineDerivationError(
      `Outline path produced ${normalized.length} point(s); at least 2 are required`,
    );
  }

  if (options.maxPoints !== undefined) {
    return decimate(normalized, Math.max(2, Math.floor(options.maxPoints)));
  }
  return normalized;
}

export interface BuildStrokeFromOutlineInput {
  index: number;
  outlinePath: string;
  bounds: StrokeCoordinateSystem;
  /** Defaults to UNVERIFIED — derived geometry is never authoritative. */
  qualityStatus?: StrokeQualityStatus;
  options?: DeriveCenterlineOptions;
}

/**
 * Build a complete `ReferenceStroke` from an outline path.
 *
 * The centerline is derived by polyline sampling; `directionVerified` is
 * always `false` because outline traversal order does not prove writing
 * direction (PRD section 16.8).
 */
export function buildReferenceStrokeFromOutline(
  input: BuildStrokeFromOutlineInput,
): ReferenceStroke {
  const centerline = deriveCenterlineFromOutline(input.outlinePath, input.bounds, input.options);
  return {
    index: input.index,
    outlinePath: input.outlinePath,
    centerline,
    startAnchor: centerline[0]!,
    endAnchor: centerline[centerline.length - 1]!,
    directionVerified: false,
    qualityStatus: input.qualityStatus ?? 'UNVERIFIED',
  };
}

export interface BuildStrokeFromCenterlineInput {
  index: number;
  /** Centerline points in the source coordinate space. */
  centerline: readonly SourcePoint[];
  bounds: StrokeCoordinateSystem;
  outlinePath?: string;
  /**
   * Defaults to `false`. Set `true` only when the source dataset (or a
   * reviewer) has confirmed the trajectory direction.
   */
  directionVerified?: boolean;
  qualityStatus?: StrokeQualityStatus;
}

/**
 * Build a `ReferenceStroke` from explicit source-space centerline points.
 *
 * @throws CenterlineDerivationError when fewer than two points remain after
 *   normalization.
 */
export function buildReferenceStrokeFromCenterline(
  input: BuildStrokeFromCenterlineInput,
): ReferenceStroke {
  const centerline = dedupe(normalizePoints(input.centerline, input.bounds));
  if (centerline.length < 2) {
    throw new CenterlineDerivationError(
      `Centerline has ${centerline.length} distinct point(s); at least 2 are required`,
    );
  }
  const stroke: ReferenceStroke = {
    index: input.index,
    centerline,
    startAnchor: centerline[0]!,
    endAnchor: centerline[centerline.length - 1]!,
    directionVerified: input.directionVerified ?? false,
    qualityStatus: input.qualityStatus ?? (input.directionVerified ? 'REVIEWED' : 'UNVERIFIED'),
  };
  if (input.outlinePath !== undefined) {
    stroke.outlinePath = input.outlinePath;
  }
  return stroke;
}
