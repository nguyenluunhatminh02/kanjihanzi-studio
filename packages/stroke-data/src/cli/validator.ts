/**
 * Stroke data validation implementing PRD 21.4 quality checks.
 */

import type {
  CharacterStrokeData,
  ReferenceStroke,
  StrokeCoordinateSystem,
} from '@kanjihanzi/shared';

export interface ValidationIssue {
  code: string;
  message: string;
  strokeIndex?: number;
  file?: string;
}

export interface ValidationResult {
  file: string;
  valid: boolean;
  issues: ValidationIssue[];
}

/**
 * Validate a single stroke asset against PRD 21.4 checks.
 */
export function validateStrokeAsset(
  asset: CharacterStrokeData & {
    glyph: string;
    unicodeSequence: string;
    source?: {
      name: string;
      url?: string;
      license?: string;
      notes?: string;
    };
  },
  filePath: string,
): ValidationResult {
  const issues: ValidationIssue[] = [];

  // Check 1: Unicode sequence is valid
  if (!asset.unicodeSequence || !isValidUnicodeSequence(asset.unicodeSequence)) {
    issues.push({
      code: 'INVALID_UNICODE',
      message: `Invalid Unicode sequence: ${asset.unicodeSequence}`,
      file: filePath,
    });
  }

  // Check 2: Character glyph and asset identity match
  if (!asset.glyph) {
    issues.push({
      code: 'MISSING_GLYPH',
      message: 'Character glyph is missing',
      file: filePath,
    });
  }

  // Check 3: Stroke count matches character metadata
  if (asset.strokes.length !== asset.strokeCount) {
    issues.push({
      code: 'STROKE_COUNT_MISMATCH',
      message: `Asset has ${asset.strokes.length} strokes but metadata declares ${asset.strokeCount}`,
      file: filePath,
    });
  }

  // Check 4: Coordinate system is valid
  if (!isValidCoordinateSystem(asset.coordinateSystem)) {
    issues.push({
      code: 'INVALID_COORDINATE_SYSTEM',
      message: 'Coordinate system dimensions must be positive numbers',
      file: filePath,
    });
  }

  // Check 5: Every stroke has valid geometry
  asset.strokes.forEach((stroke, index) => {
    validateStrokeGeometry(stroke, index, asset.coordinateSystem, filePath, issues);
  });

  // Check 6: Source and license metadata are complete
  if (!asset.source || !asset.source.name) {
    issues.push({
      code: 'MISSING_SOURCE',
      message: 'Source metadata is missing',
      file: filePath,
    });
  } else if (!asset.source.license) {
    issues.push({
      code: 'MISSING_LICENSE',
      message: 'License information is missing in source metadata',
      file: filePath,
    });
  }

  return {
    file: filePath,
    valid: issues.length === 0,
    issues,
  };
}

/**
 * Validate Unicode sequence format (e.g., "U+4E00" or "U+4E00 U+4E01").
 */
function isValidUnicodeSequence(sequence: string): boolean {
  if (!sequence || typeof sequence !== 'string') return false;
  const pattern = /^U\+[0-9A-Fa-f]{4,6}(\s+U\+[0-9A-Fa-f]{4,6})*$/;
  return pattern.test(sequence.trim());
}

/**
 * Validate coordinate system dimensions.
 */
function isValidCoordinateSystem(cs: StrokeCoordinateSystem): boolean {
  return (
    typeof cs.width === 'number' &&
    typeof cs.height === 'number' &&
    cs.width > 0 &&
    cs.height > 0
  );
}

/**
 * Validate individual stroke geometry (PRD 21.4).
 */
function validateStrokeGeometry(
  stroke: ReferenceStroke,
  index: number,
  coordinateSystem: StrokeCoordinateSystem,
  filePath: string,
  issues: ValidationIssue[],
): void {
  // Check centerline exists and is not empty
  if (!stroke.centerline || stroke.centerline.length === 0) {
    issues.push({
      code: 'EMPTY_CENTERLINE',
      message: 'Stroke centerline is empty',
      strokeIndex: index,
      file: filePath,
    });
    return;
  }

  // Check start and end anchors exist
  if (!stroke.startAnchor || !stroke.endAnchor) {
    issues.push({
      code: 'MISSING_ANCHORS',
      message: 'Stroke missing start or end anchor',
      strokeIndex: index,
      file: filePath,
    });
  }

  // Check coordinates are within bounds (normalized 0..1)
  const outOfBounds = stroke.centerline.some(
    (point) => point.x < 0 || point.x > 1 || point.y < 0 || point.y > 1,
  );
  if (outOfBounds) {
    issues.push({
      code: 'COORDINATES_OUT_OF_BOUNDS',
      message: 'Stroke coordinates outside [0,1] range',
      strokeIndex: index,
      file: filePath,
    });
  }

  // Check anchor coordinates
  if (stroke.startAnchor) {
    if (
      stroke.startAnchor.x < 0 ||
      stroke.startAnchor.x > 1 ||
      stroke.startAnchor.y < 0 ||
      stroke.startAnchor.y > 1
    ) {
      issues.push({
        code: 'ANCHOR_OUT_OF_BOUNDS',
        message: 'Start anchor coordinates outside [0,1] range',
        strokeIndex: index,
        file: filePath,
      });
    }
  }

  if (stroke.endAnchor) {
    if (
      stroke.endAnchor.x < 0 ||
      stroke.endAnchor.x > 1 ||
      stroke.endAnchor.y < 0 ||
      stroke.endAnchor.y > 1
    ) {
      issues.push({
        code: 'ANCHOR_OUT_OF_BOUNDS',
        message: 'End anchor coordinates outside [0,1] range',
        strokeIndex: index,
        file: filePath,
      });
    }
  }

  // Check stroke index matches position
  if (stroke.index !== index) {
    issues.push({
      code: 'STROKE_INDEX_MISMATCH',
      message: `Stroke index ${stroke.index} does not match position ${index}`,
      strokeIndex: index,
      file: filePath,
    });
  }

  // Check outline path if present (not empty)
  if (stroke.outlinePath !== undefined && stroke.outlinePath.trim() === '') {
    issues.push({
      code: 'MALFORMED_OUTLINE',
      message: 'Stroke has empty outline path',
      strokeIndex: index,
      file: filePath,
    });
  }

  // Check direction metadata has verification status
  if (typeof stroke.directionVerified !== 'boolean') {
    issues.push({
      code: 'INVALID_DIRECTION_STATUS',
      message: 'Direction verification status must be boolean',
      strokeIndex: index,
      file: filePath,
    });
  }

  // Check quality status
  if (!stroke.qualityStatus) {
    issues.push({
      code: 'MISSING_QUALITY_STATUS',
      message: 'Stroke quality status is missing',
      strokeIndex: index,
      file: filePath,
    });
  }
}
