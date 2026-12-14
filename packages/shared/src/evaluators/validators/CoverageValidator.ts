/**
 * CoverageValidator — validates how much of the reference centerline was covered.
 *
 * Measures what percentage of the reference trajectory the user stroke followed.
 * Returns INSUFFICIENT_COVERAGE if the coverage is below the threshold.
 */

import type { NormalizedPoint, StrokeErrorCode } from '../../domain/stroke';
import type { StrokeValidator, StrokeValidatorInput, ValidatorResult } from '../types';

export class CoverageValidator implements StrokeValidator {
  /**
   * Minimum coverage ratio (0-1) to avoid INSUFFICIENT_COVERAGE.
   * Default is 0.6 (60% of reference path must be covered).
   */
  private readonly minCoverage: number;

  /**
   * Maximum distance (in normalized coordinates) to consider a user point
   * as "covering" a reference point. Default is 0.1 (10% of canvas).
   */
  private readonly coverageDistanceThreshold: number;

  constructor(minCoverage: number = 0.6, coverageDistanceThreshold: number = 0.1) {
    this.minCoverage = minCoverage;
    this.coverageDistanceThreshold = coverageDistanceThreshold;
  }

  validate(input: StrokeValidatorInput): ValidatorResult {
    const { referenceStroke, normalizedUserPoints } = input;
    const errors: StrokeErrorCode[] = [];

    const referenceCenterline = referenceStroke.centerline;

    // Handle edge cases
    if (referenceCenterline.length === 0) {
      return {
        errors: [],
        metrics: {
          coverage: 1,
        },
      };
    }

    if (normalizedUserPoints.length === 0) {
      return {
        errors: ['INSUFFICIENT_COVERAGE'],
        metrics: {
          coverage: 0,
        },
      };
    }

    // For each reference point, check if any user point is within threshold distance
    let coveredCount = 0;

    for (const refPoint of referenceCenterline) {
      let isCovered = false;

      for (const userPoint of normalizedUserPoints) {
        const distance = this.computeDistance(refPoint, userPoint);
        if (distance <= this.coverageDistanceThreshold) {
          isCovered = true;
          break;
        }
      }

      if (isCovered) {
        coveredCount++;
      }
    }

    const coverage = coveredCount / referenceCenterline.length;

    if (coverage < this.minCoverage) {
      errors.push('INSUFFICIENT_COVERAGE');
    }

    return {
      errors,
      metrics: {
        coverage,
        coveredPoints: coveredCount,
        totalReferencePoints: referenceCenterline.length,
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
