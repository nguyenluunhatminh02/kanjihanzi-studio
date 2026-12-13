import { Injectable } from '@nestjs/common';
import type { StrokeDataValidationIssue, ReferenceStroke, StrokeCoordinateSystem } from '@kanjihanzi/shared';

/**
 * Stroke data validation service (PRD section 21.4).
 * Implements all data quality checks before publishing.
 */
@Injectable()
export class StrokeDataValidator {
  /**
   * Validate stroke data against PRD 21.4 quality checks.
   */
  validate(
    characterStrokeCount: number,
    coordinateSystem: StrokeCoordinateSystem,
    strokes: ReferenceStroke[],
    directionVerified: boolean,
  ): StrokeDataValidationIssue[] {
    const issues: StrokeDataValidationIssue[] = [];

    // Check 1: Stroke count matches character metadata
    if (strokes.length !== characterStrokeCount) {
      issues.push({
        code: 'STROKE_COUNT_MISMATCH',
        message: `Asset has ${strokes.length} strokes but character expects ${characterStrokeCount}`,
      });
    }

    // Check 2: Every stroke has valid geometry
    strokes.forEach((stroke, index) => {
      // Check centerline exists and is not empty
      if (!stroke.centerline || stroke.centerline.length === 0) {
        issues.push({
          code: 'EMPTY_CENTERLINE',
          message: 'Stroke centerline is empty',
          strokeIndex: index,
        });
      }

      // Check start and end anchors exist
      if (!stroke.startAnchor || !stroke.endAnchor) {
        issues.push({
          code: 'MISSING_ANCHORS',
          message: 'Stroke missing start or end anchor',
          strokeIndex: index,
        });
      }

      // Check coordinates are within bounds
      if (stroke.centerline) {
        const outOfBounds = stroke.centerline.some(
          (point) =>
            point.x < 0 || point.x > 1 || point.y < 0 || point.y > 1,
        );
        if (outOfBounds) {
          issues.push({
            code: 'COORDINATES_OUT_OF_BOUNDS',
            message: 'Stroke coordinates outside [0,1] range',
            strokeIndex: index,
          });
        }
      }

      // Check stroke index matches position
      if (stroke.index !== index) {
        issues.push({
          code: 'STROKE_INDEX_MISMATCH',
          message: `Stroke index ${stroke.index} does not match position ${index}`,
          strokeIndex: index,
        });
      }

      // Check outline path if present
      if (stroke.outlinePath !== undefined && stroke.outlinePath.trim() === '') {
        issues.push({
          code: 'MALFORMED_OUTLINE',
          message: 'Stroke has empty outline path',
          strokeIndex: index,
        });
      }
    });

    // Check 3: Coordinate system is valid
    if (
      !coordinateSystem.width ||
      !coordinateSystem.height ||
      coordinateSystem.width <= 0 ||
      coordinateSystem.height <= 0
    ) {
      issues.push({
        code: 'INVALID_COORDINATE_SYSTEM',
        message: 'Coordinate system dimensions must be positive',
      });
    }

    // Check 4: Direction metadata status
    if (typeof directionVerified !== 'boolean') {
      issues.push({
        code: 'INVALID_DIRECTION_STATUS',
        message: 'Direction verification status must be boolean',
      });
    }

    return issues;
  }
}