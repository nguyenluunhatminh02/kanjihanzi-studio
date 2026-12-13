/**
 * Stroke record validation used by the import pipeline (PRD section 21.4).
 * Operates on normalized SourceRecord / NormalizedRecord shapes.
 */

import type {
  NormalizedRecord,
  SourceRecord,
  ValidationIssue,
} from './types';

/**
 * Validate a source record before normalization.
 * Returns issues; empty array means the record is acceptable.
 */
export function validateSourceRecord(record: SourceRecord): ValidationIssue[] {
  const issues: ValidationIssue[] = [];

  if (!record.identity.languageCode || record.identity.languageCode.trim() === '') {
    issues.push({ code: 'MISSING_LANGUAGE', message: 'Language code is required' });
  }
  if (!record.identity.scriptVariant || record.identity.scriptVariant.trim() === '') {
    issues.push({
      code: 'MISSING_SCRIPT_VARIANT',
      message: 'Script variant is required',
    });
  }

  const cs = record.coordinateSystem;
  if (
    typeof cs.width !== 'number' ||
    typeof cs.height !== 'number' ||
    !Number.isFinite(cs.width) ||
    !Number.isFinite(cs.height) ||
    cs.width <= 0 ||
    cs.height <= 0
  ) {
    issues.push({
      code: 'INVALID_COORDINATE_SYSTEM',
      message: 'Coordinate system dimensions must be positive finite numbers',
    });
  }

  if (
    typeof record.strokeCount !== 'number' ||
    !Number.isInteger(record.strokeCount) ||
    record.strokeCount <= 0
  ) {
    issues.push({
      code: 'STROKE_COUNT_MISMATCH',
      message: `Declared strokeCount must be a positive integer (got ${String(record.strokeCount)})`,
    });
  } else if (record.strokeCount !== record.strokes.length) {
    issues.push({
      code: 'STROKE_COUNT_MISMATCH',
      message: `Asset has ${record.strokes.length} strokes but declares strokeCount=${record.strokeCount}`,
    });
  }

  // Source records live in the declared coordinate space (e.g. 0..109),
  // not yet in normalized 0..1 space, so bounds are checked against the
  // declared dimensions here. Normalized records use the 0..1 bounds.
  const bounds =
    Number.isFinite(cs.width) && cs.width > 0 && Number.isFinite(cs.height) && cs.height > 0
      ? { width: cs.width, height: cs.height }
      : undefined;
  issues.push(...validateStrokesGeneric(record.strokes, bounds));
  return issues;
}

/**
 * Validate a fully normalized record (post identity + coordinate normalization).
 * Coordinates must already be in [0, 1].
 */
export function validateNormalizedRecord(record: NormalizedRecord): ValidationIssue[] {
  const issues: ValidationIssue[] = [];

  if (!record.identity.languageCode || record.identity.languageCode.trim() === '') {
    issues.push({ code: 'MISSING_LANGUAGE', message: 'Language code is required' });
  }
  if (!record.identity.scriptVariant || record.identity.scriptVariant.trim() === '') {
    issues.push({
      code: 'MISSING_SCRIPT_VARIANT',
      message: 'Script variant is required',
    });
  }

  const cs = record.coordinateSystem;
  if (
    typeof cs.width !== 'number' ||
    typeof cs.height !== 'number' ||
    !Number.isFinite(cs.width) ||
    !Number.isFinite(cs.height) ||
    cs.width <= 0 ||
    cs.height <= 0
  ) {
    issues.push({
      code: 'INVALID_COORDINATE_SYSTEM',
      message: 'Coordinate system dimensions must be positive finite numbers',
    });
  }

  if (record.strokeCount !== record.strokes.length) {
    issues.push({
      code: 'STROKE_COUNT_MISMATCH',
      message: `Asset has ${record.strokes.length} strokes but declares strokeCount=${record.strokeCount}`,
    });
  }

  // Normalized records must already live in the 0..1 space.
  issues.push(...validateStrokesGeneric(record.strokes, { width: 1, height: 1 }));
  return issues;
}

/**
 * Shared per-stroke geometry checks.
 * Accepts strokes with optional anchors (SourceStroke) or required anchors
 * (NormalizedStroke).
 *
 * @param bounds Coordinate bounds the centerline must stay within.
 *               Defaults to the normalized unit square {0..1}; source
 *               records pass their declared coordinate system instead.
 */
function validateStrokesGeneric(
  strokes: ReadonlyArray<{
    index: number;
    centerline: ReadonlyArray<{ x: number; y: number }>;
    startAnchor?: { x: number; y: number } | null;
    endAnchor?: { x: number; y: number } | null;
    outlinePath?: string;
    directionVerified?: boolean;
  }>,
  bounds: { width: number; height: number } = { width: 1, height: 1 },
): ValidationIssue[] {
  const issues: ValidationIssue[] = [];

  strokes.forEach((stroke, position) => {
    if (stroke.index !== position) {
      issues.push({
        code: 'STROKE_INDEX_MISMATCH',
        message: `Stroke index ${stroke.index} does not match position ${position}`,
        strokeIndex: position,
      });
    }

    if (!Array.isArray(stroke.centerline) || stroke.centerline.length === 0) {
      issues.push({
        code: 'EMPTY_CENTERLINE',
        message: 'Stroke centerline is empty',
        strokeIndex: position,
      });
    } else {
      const bad = stroke.centerline.some(
        (p) =>
          typeof p.x !== 'number' ||
          typeof p.y !== 'number' ||
          !Number.isFinite(p.x) ||
          !Number.isFinite(p.y),
      );
      if (bad) {
        issues.push({
          code: 'INVALID_STROKE_GEOMETRY',
          message: 'Stroke centerline contains non-finite coordinates',
          strokeIndex: position,
        });
      } else {
        const oob = stroke.centerline.some(
          (p) =>
            p.x < 0 ||
            p.x > bounds.width ||
            p.y < 0 ||
            p.y > bounds.height,
        );
        if (oob) {
          issues.push({
            code: 'COORDINATES_OUT_OF_BOUNDS',
            message: `Stroke coordinates outside [0,${bounds.width}] x [0,${bounds.height}] range`,
            strokeIndex: position,
          });
        }
      }
    }

    if (
      stroke.startAnchor === undefined ||
      stroke.startAnchor === null ||
      stroke.endAnchor === undefined ||
      stroke.endAnchor === null
    ) {
      issues.push({
        code: 'MISSING_ANCHORS',
        message: 'Stroke missing start or end anchor',
        strokeIndex: position,
      });
    }

    if (stroke.outlinePath !== undefined && stroke.outlinePath.trim() === '') {
      issues.push({
        code: 'MALFORMED_OUTLINE',
        message: 'Stroke has empty outline path',
        strokeIndex: position,
      });
    }

    if (stroke.directionVerified !== undefined && typeof stroke.directionVerified !== 'boolean') {
      issues.push({
        code: 'INVALID_DIRECTION_STATUS',
        message: 'Direction verification status must be boolean',
        strokeIndex: position,
      });
    }
  });

  return issues;
}
