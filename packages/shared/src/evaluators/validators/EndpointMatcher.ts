/**
 * EndpointMatcher — validates that stroke start and end points match the reference.
 *
 * Compares the first and last points of the user stroke with the reference
 * startAnchor and endAnchor. Returns START_POINT_MISMATCH or END_POINT_MISMATCH
 * if the distance exceeds the configured threshold.
 */

import type { NormalizedPoint, StrokeErrorCode } from '../../domain/stroke';
import type { StrokeValidator, StrokeValidatorInput, ValidatorResult } from '../types';

export class EndpointMatcher implements StrokeValidator {
  /**
   * Maximum distance (in normalized coordinates 0-1) to consider endpoints matching.
   * Default is 0.15 (15% of canvas dimension).
   */
  private readonly startThreshold: number;
  private readonly endThreshold: number;

  constructor(startThreshold: number = 0.15, endThreshold: number = 0.15) {
    this.startThreshold = startThreshold;
    this.endThreshold = endThreshold;
  }

  validate(input: StrokeValidatorInput): ValidatorResult {
    const { referenceStroke, normalizedUserPoints } = input;
    const errors: StrokeErrorCode[] = [];

    if (normalizedUserPoints.length === 0) {
      return {
        errors: ['START_POINT_MISMATCH', 'END_POINT_MISMATCH'],
        metrics: {
          startDistance: 1,
          endDistance: 1,
        },
      };
    }

    const userStart = normalizedUserPoints[0]!;
    const userEnd = normalizedUserPoints[normalizedUserPoints.length - 1]!;
    const refStart = referenceStroke.startAnchor;
    const refEnd = referenceStroke.endAnchor;

    const startDistance = this.computeDistance(userStart, refStart);
    const endDistance = this.computeDistance(userEnd, refEnd);

    if (startDistance > this.startThreshold) {
      errors.push('START_POINT_MISMATCH');
    }

    if (endDistance > this.endThreshold) {
      errors.push('END_POINT_MISMATCH');
    }

    return {
      errors,
      metrics: {
        startDistance,
        endDistance,
      },
    };
  }

  /**
   * Compute Euclidean distance between two normalized points.
   */
  private computeDistance(p1: NormalizedPoint, p2: NormalizedPoint): number {
    const dx = p1.x - p2.x;
    const dy = p1.y - p2.y;
    return Math.sqrt(dx * dx + dy * dy);
  }
}
