/**
 * LengthValidator — validates that the stroke length is within acceptable range.
 *
 * Compares the path length of the user stroke with the reference centerline.
 * Returns STROKE_TOO_SHORT or STROKE_TOO_LONG if the ratio is outside thresholds.
 */

import type { NormalizedPoint, StrokeErrorCode } from '../../domain/stroke';
import type { StrokeValidator, StrokeValidatorInput, ValidatorResult } from '../types';

export class LengthValidator implements StrokeValidator {
  /**
   * Minimum ratio of user length to reference length to avoid STROKE_TOO_SHORT.
   * Default is 0.7 (70% of reference length).
   */
  private readonly minLengthRatio: number;

  /**
   * Maximum ratio of user length to reference length to avoid STROKE_TOO_LONG.
   * Default is 1.5 (150% of reference length).
   */
  private readonly maxLengthRatio: number;

  constructor(minLengthRatio: number = 0.7, maxLengthRatio: number = 1.5) {
    this.minLengthRatio = minLengthRatio;
    this.maxLengthRatio = maxLengthRatio;
  }

  validate(input: StrokeValidatorInput): ValidatorResult {
    const { referenceStroke, normalizedUserPoints } = input;
    const errors: StrokeErrorCode[] = [];

    const userLength = this.computePathLength(normalizedUserPoints);
    const referenceLength = this.computePathLength(referenceStroke.centerline);

    // Handle edge case where reference length is zero
    if (referenceLength < 1e-6) {
      return {
        errors: [],
        metrics: {
          lengthRatio: userLength < 1e-6 ? 1 : 0,
          userLength,
          referenceLength,
        },
      };
    }

    const lengthRatio = userLength / referenceLength;

    if (lengthRatio < this.minLengthRatio) {
      errors.push('STROKE_TOO_SHORT');
    } else if (lengthRatio > this.maxLengthRatio) {
      errors.push('STROKE_TOO_LONG');
    }

    return {
      errors,
      metrics: {
        lengthRatio,
        userLength,
        referenceLength,
      },
    };
  }

  /**
   * Compute the total path length of a sequence of points.
   */
  private computePathLength(points: NormalizedPoint[]): number {
    if (points.length < 2) {
      return 0;
    }

    let length = 0;
    for (let i = 1; i < points.length; i++) {
      const prev = points[i - 1]!;
      const curr = points[i]!;
      const dx = curr.x - prev.x;
      const dy = curr.y - prev.y;
      length += Math.sqrt(dx * dx + dy * dy);
    }

    return length;
  }
}
