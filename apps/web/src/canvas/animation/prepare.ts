/**
 * Progressive centerline extraction for stroke animation.
 *
 * Turns raw ReferenceStroke data into an immutable, precomputed model:
 * cumulative arc lengths per point, total length, resolved duration and
 * direction trust. Prepared once so the animation loop only interpolates.
 */

import type {
  CharacterStrokeData,
  NormalizedPoint,
  ReferenceStroke,
} from "@kanjihanzi/shared";
import type {
  DirectionTrust,
  PrepareAnimationResult,
  PreparedAnimationModel,
  PreparedStroke,
  StrokeDataSource,
  StrokeDataAvailability,
} from "./types";

/** Default milliseconds allotted to one point-to-point segment at 1x. */
export const DEFAULT_MS_PER_SEGMENT = 90;
/** Default minimum stroke duration at 1x. */
export const DEFAULT_MIN_STROKE_MS = 400;
/** Default maximum stroke duration at 1x. */
export const DEFAULT_MAX_STROKE_MS = 1400;

/** Options accepted by prepareStrokeAnimation. */
export interface PrepareStrokeAnimationOptions {
  msPerSegment?: number;
  minStrokeMs?: number;
  maxStrokeMs?: number;
}

/**
 * Euclidean distance between two normalized points.
 * Exported for unit testing and reuse by other canvas modules.
 */
export function distance(a: NormalizedPoint, b: NormalizedPoint): number {
  const dx = a.x - b.x;
  const dy = a.y - b.y;
  return Math.sqrt(dx * dx + dy * dy);
}

/**
 * Computes the cumulative arc length of a centerline.
 * Result has the same length as points; entry 0 is always 0.
 */
export function computeCumulativeLengths(
  points: readonly NormalizedPoint[],
): number[] {
  const lengths: number[] = new Array(points.length);
  lengths[0] = 0;
  for (let i = 1; i < points.length; i += 1) {
    const previous = points[i - 1];
    const current = points[i];
    if (!previous || !current) {
      lengths[i] = lengths[i - 1] ?? 0;
      continue;
    }
    lengths[i] = (lengths[i - 1] ?? 0) + distance(previous, current);
  }
  return lengths;
}

/**
 * Maps arc-length progress in [0, 1] onto the point index and intra-segment
 * fraction of a centerline. Handles zero-length centerlines safely.
 */
export function locateProgress(
  cumulativeLengths: readonly number[],
  totalLength: number,
  progress: number,
): { segmentIndex: number; segmentFraction: number } {
  const clamped = Math.min(1, Math.max(0, progress));
  if (cumulativeLengths.length === 0) {
    return { segmentIndex: 0, segmentFraction: 0 };
  }
  if (totalLength <= 0) {
    return {
      segmentIndex: Math.max(0, cumulativeLengths.length - 1),
      segmentFraction: 0,
    };
  }
  const target = clamped * totalLength;
  for (let i = 1; i < cumulativeLengths.length; i += 1) {
    const previous = cumulativeLengths[i - 1] ?? 0;
    const current = cumulativeLengths[i] ?? 0;
    if (target <= current || i === cumulativeLengths.length - 1) {
      const span = current - previous;
      const segmentFraction =
        span <= 0 ? 1 : Math.min(1, Math.max(0, (target - previous) / span));
      return { segmentIndex: i, segmentFraction };
    }
  }
  return {
    segmentIndex: Math.max(0, cumulativeLengths.length - 1),
    segmentFraction: 1,
  };
}

/**
 * Derives the direction trust tier for a stroke (FR-021).
 * VERIFIED requires both explicit verification and verified quality status.
 * An unverified approximation is never presented as authoritative.
 */
export function resolveDirectionTrust(stroke: ReferenceStroke): DirectionTrust {
  if (stroke.directionVerified && stroke.qualityStatus === "VERIFIED") {
    return "verified";
  }
  return "approximate";
}

/**
 * True when a centerline can be progressively drawn.
 * Points must be finite and inside the 0..1 normalized space.
 */
export function isDrawableCenterline(
  points: readonly NormalizedPoint[] | undefined,
): points is readonly NormalizedPoint[] {
  if (!points || points.length === 0) {
    return false;
  }
  return points.every(
    (point) =>
      Number.isFinite(point.x) &&
      Number.isFinite(point.y) &&
      point.x >= 0 &&
      point.x <= 1 &&
      point.y >= 0 &&
      point.y <= 1,
  );
}

/**
 * Normalizes the stroke source into an ordered, drawable list.
 * Missing data yields an empty list so the caller can show a fallback (FR-020).
 */
export function extractStrokes(source: StrokeDataSource): ReferenceStroke[] {
  if (!source) {
    return [];
  }
  const strokes = Array.isArray(source) ? source : source.strokes;
  if (!Array.isArray(strokes) || strokes.length === 0) {
    return [];
  }
  return [...strokes].sort((a, b) => a.index - b.index);
}

/** Clamps a value into an inclusive range. */
function clamp(value: number, min: number, max: number): number {
  return Math.min(max, Math.max(min, value));
}

/**
 * Prepares a stroke data source for progressive animation.
 *
 * Returns a model even when data is incomplete so the UI can distinguish
 * "ready" from "missing"/"partial" and degrade gracefully (FR-020).
 */
export function prepareStrokeAnimation(
  source: StrokeDataSource,
  options: PrepareStrokeAnimationOptions = {},
): PrepareAnimationResult {
  const msPerSegment = options.msPerSegment ?? DEFAULT_MS_PER_SEGMENT;
  const minStrokeMs = options.minStrokeMs ?? DEFAULT_MIN_STROKE_MS;
  const maxStrokeMs = options.maxStrokeMs ?? DEFAULT_MAX_STROKE_MS;

  const rawStrokes = extractStrokes(source);

  if (rawStrokes.length === 0) {
    const model: PreparedAnimationModel = {
      strokes: [],
      strokeCount: 0,
      dataAvailability: "missing",
      hasUnverifiedDirection: false,
      directionTrust: "none",
    };
    return {
      model,
      unavailableReason: "Stroke data is missing or contains no strokes.",
    };
  }

  const drawable: ReferenceStroke[] = [];
  const skipped: number[] = [];
  for (const stroke of rawStrokes) {
    if (isDrawableCenterline(stroke.centerline)) {
      drawable.push(stroke);
    } else {
      skipped.push(stroke.index + 1);
    }
  }

  if (drawable.length === 0) {
    const model: PreparedAnimationModel = {
      strokes: [],
      strokeCount: rawStrokes.length,
      dataAvailability: "missing",
      hasUnverifiedDirection: false,
      directionTrust: "none",
    };
    return {
      model,
      unavailableReason:
        "Stroke centerlines are missing or invalid for every stroke.",
    };
  }

  const strokes: PreparedStroke[] = drawable.map((reference, orderIndex) => {
    const points = reference.centerline;
    const cumulativeLengths = computeCumulativeLengths(points);
    const totalLength = cumulativeLengths[cumulativeLengths.length - 1] ?? 0;
    const segmentCount = Math.max(1, points.length - 1);
    const scaledMs = segmentCount * msPerSegment;
    const durationMs = clamp(scaledMs, minStrokeMs, maxStrokeMs);
    const directionTrust = resolveDirectionTrust(reference);
    return {
      reference,
      index: orderIndex,
      number: orderIndex + 1,
      cumulativeLengths,
      totalLength,
      durationMs,
      directionTrust,
    };
  });

  const hasUnverifiedDirection = strokes.some(
    (stroke) => stroke.directionTrust !== "verified",
  );
  const directionTrust: DirectionTrust = hasUnverifiedDirection
    ? "approximate"
    : "verified";

  const dataAvailability: StrokeDataAvailability =
    drawable.length === rawStrokes.length ? "ready" : "partial";

  const model: PreparedAnimationModel = {
    strokes,
    strokeCount: rawStrokes.length,
    dataAvailability,
    hasUnverifiedDirection,
    directionTrust,
  };

  const unavailableReason =
    dataAvailability === "partial"
      ? `Stroke data is incomplete: ${skipped.length} of ${rawStrokes.length} strokes could not be drawn.`
      : undefined;

  return { model, unavailableReason };
}

/**
 * Convenience helper that prepares a CharacterStrokeData asset or a bare
 * stroke array. Returns null when the source is unusable.
 */
export function prepareFromCharacterStrokeData(
  source: CharacterStrokeData | ReferenceStroke[] | null | undefined,
  options?: PrepareStrokeAnimationOptions,
): PreparedAnimationModel | null {
  const result = prepareStrokeAnimation(source, options);
  return result.model.dataAvailability === "missing" ? null : result.model;
}
