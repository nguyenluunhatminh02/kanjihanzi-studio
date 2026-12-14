/**
 * DirectionValidator — validates that the stroke trajectory proceeds in the expected direction.
 *
 * Only runs when referenceStroke.directionVerified is true.
 * If direction metadata is not verified, this validator skips and returns empty errors,
 * allowing the caller to renormalize weights.
 */

import type { NormalizedPoint, StrokeErrorCode } from '../../domain/stroke';
import type { StrokeValidator, StrokeValidatorInput, ValidatorResult } from '../types';

export class DirectionValidator implements StrokeValidator {
  /**
   * Minimum similarity threshold (0-1) to consider direction correct.
   * Below this threshold, WRONG_DIRECTION is returned.
   */
  private readonly directionThreshold: number;

  constructor(directionThreshold: number = 0.7) {
    this.directionThreshold = directionThreshold;
  }

  validate(input: StrokeValidatorInput): ValidatorResult {
    const { referenceStroke, normalizedUserPoints } = input;
    const errors: StrokeErrorCode[] = [];

    // Skip validation if direction metadata is not verified
    if (!referenceStroke.directionVerified) {
      return {
        errors: [],
        metrics: {
          skipped: 1,
        },
      };
    }

    const referenceCenterline = referenceStroke.centerline;

    // Need at least 2 points to compute direction
    if (normalizedUserPoints.length < 2 || referenceCenterline.length < 2) {
      return {
        errors: [],
        metrics: {
          directionSimilarity: 0,
        },
      };
    }

    // Compute overall direction vectors
    const userDirection = this.computeDirectionVector(normalizedUserPoints);
    const referenceDirection = this.computeDirectionVector(referenceCenterline);

    // Compute similarity (dot product of normalized vectors)
    const similarity = this.computeDirectionSimilarity(userDirection, referenceDirection);

    if (similarity < this.directionThreshold) {
      errors.push('WRONG_DIRECTION');
    }

    return {
      errors,
      metrics: {
        directionSimilarity: similarity,
      },
    };
  }

  /**
   * Compute the overall direction vector from a sequence of points.
   * Returns a normalized vector (dx, dy).
   */
  private computeDirectionVector(points: NormalizedPoint[]): { dx: number; dy: number } {
    const first = points[0]!;
    const last = points[points.length - 1]!;

    const dx = last.x - first.x;
    const dy = last.y - first.y;

    // Normalize the vector
    const magnitude = Math.sqrt(dx * dx + dy * dy);

    if (magnitude < 1e-6) {
      return { dx: 0, dy: 0 };
    }

    return {
      dx: dx / magnitude,
      dy: dy / magnitude,
    };
  }

  /**
   * Compute similarity between two direction vectors.
   * Returns a value between -1 and 1, where 1 means identical direction.
   */
  private computeDirectionSimilarity(
    v1: { dx: number; dy: number },
    v2: { dx: number; dy: number },
  ): number {
    // Dot product
    const dot = v1.dx * v2.dx + v1.dy * v2.dy;

    // Clamp to [-1, 1]
    return Math.max(-1, Math.min(1, dot));
  }
}
