/**
 * Client-side stroke-data validation for the admin import flow (PRD 21.4).
 *
 * Runs the data quality checks that only depend on the payload itself so the
 * admin sees a report before POSTing to the API. The server re-runs the full
 * suite on /admin/stroke-data/:id/validate; both feed ValidationReport.
 */

import type {
  ImportStrokeDataRequest,
  StrokeDataValidationIssue,
} from "@kanjihanzi/shared";

/** Result of validating an import draft. */
export interface DraftValidationResult {
  valid: boolean;
  issues: StrokeDataValidationIssue[];
}

const SCRIPT_VARIANTS = [
  "JAPANESE_KANJI",
  "CHINESE_SIMPLIFIED",
  "CHINESE_TRADITIONAL",
];

/**
 * Validate an import draft against the PRD 21.4 checks that apply to the
 * payload alone (geometry, counts, bounds, provenance completeness).
 *
 * Checks intentionally mirror apps/api StrokeDataValidator so pre-import
 * feedback matches the server report.
 */
export function validateImportDraft(
  request: ImportStrokeDataRequest
): DraftValidationResult {
  const issues: StrokeDataValidationIssue[] = [];

  // Unicode sequence / identity is checked server-side against the character
  // record; here we require the glyph-facing fields to be present at all.
  if (!request.characterId || request.characterId.trim() === "") {
    issues.push({
      code: "MISSING_CHARACTER_ID",
      message: "Character id is required",
    });
  }

  // Language and script variant presence (PRD 21.4).
  if (!SCRIPT_VARIANTS.includes(request.scriptVariant)) {
    issues.push({
      code: "MISSING_LANGUAGE_OR_SCRIPT",
      message: `Script variant "${request.scriptVariant}" is missing or not supported`,
    });
  }
  if (!request.writingStandard || request.writingStandard.trim() === "") {
    issues.push({
      code: "MISSING_WRITING_STANDARD",
      message: "Writing standard is required",
    });
  }

  // Stroke count matches the number of strokes in the asset.
  if (
    !Number.isInteger(request.strokeCount) ||
    request.strokeCount <= 0 ||
    request.strokeCount !== request.strokes.length
  ) {
    issues.push({
      code: "STROKE_COUNT_MISMATCH",
      message: `Asset declares strokeCount=${request.strokeCount} but has ${request.strokes.length} stroke(s)`,
    });
  }

  // Coordinate system must be positive and finite.
  const cs = request.coordinateSystem;
  if (
    !cs ||
    !Number.isFinite(cs.width) ||
    !Number.isFinite(cs.height) ||
    cs.width <= 0 ||
    cs.height <= 0
  ) {
    issues.push({
      code: "INVALID_COORDINATE_SYSTEM",
      message: "Coordinate system dimensions must be positive finite numbers",
    });
  }

  request.strokes.forEach((stroke, index) => {
    // Index ordering (position must match declared index).
    if (stroke.index !== index) {
      issues.push({
        code: "STROKE_INDEX_MISMATCH",
        message: `Stroke index ${stroke.index} does not match position ${index}`,
        strokeIndex: index,
      });
    }

    // Geometry: non-empty centerline with at least two points.
    if (!stroke.centerline || stroke.centerline.length === 0) {
      issues.push({
        code: "EMPTY_CENTERLINE",
        message: "Stroke centerline is empty",
        strokeIndex: index,
      });
    } else if (stroke.centerline.length < 2) {
      issues.push({
        code: "INVALID_STROKE_GEOMETRY",
        message: "Stroke centerline needs at least two points to render",
        strokeIndex: index,
      });
    }

    // Anchors required for direction evaluation.
    if (!stroke.startAnchor || !stroke.endAnchor) {
      issues.push({
        code: "MISSING_ANCHORS",
        message: "Stroke missing start or end anchor",
        strokeIndex: index,
      });
    }

    // Coordinates within declared (normalized 0..1) bounds.
    const outOfBounds = (stroke.centerline ?? []).some(
      (point) =>
        !Number.isFinite(point.x) ||
        !Number.isFinite(point.y) ||
        point.x < 0 ||
        point.x > 1 ||
        point.y < 0 ||
        point.y > 1
    );
    if (outOfBounds) {
      issues.push({
        code: "COORDINATES_OUT_OF_BOUNDS",
        message: "Stroke coordinates outside [0,1] range",
        strokeIndex: index,
      });
    }

    // Empty / malformed outline path when one is present.
    if (stroke.outlinePath !== undefined && stroke.outlinePath.trim() === "") {
      issues.push({
        code: "MALFORMED_OUTLINE",
        message: "Stroke has empty outline path",
        strokeIndex: index,
      });
    }

    // Direction metadata must carry an explicit verification flag.
    if (typeof stroke.directionVerified !== "boolean") {
      issues.push({
        code: "INVALID_DIRECTION_STATUS",
        message: "Direction verification status must be boolean",
        strokeIndex: index,
      });
    }
  });

  // Source and license metadata complete (PRD 21.2 / 21.4).
  if (!request.source?.name || request.source.name.trim() === "") {
    issues.push({
      code: "MISSING_SOURCE_METADATA",
      message: "Source name is required",
    });
  }
  if (!request.source?.license || request.source.license.trim() === "") {
    issues.push({
      code: "MISSING_SOURCE_METADATA",
      message: "Source license is required",
    });
  }

  return { valid: issues.length === 0, issues };
}
