/**
 * StrokeOrderValidator — hard gate that validates stroke order (PRD section 17.8).
 *
 * Matches each user stroke to the most similar reference stroke using endpoint
 * proximity, then walks the attempt in submission order. The first user stroke
 * whose best match is not the next expected reference stroke fails the gate
 * with WRONG_ORDER, reporting both the first unexpected stroke index and the
 * expected next stroke index so the UI can show a helpful hint.
 */

import type { NormalizedPoint, StrokeErrorCode, UserStroke } from '../../domain/stroke';
import type { SessionValidator, SessionValidatorInput, ValidatorResult } from '../types';

export interface StrokeOrderResult extends ValidatorResult {
  /** Index of the first user stroke that was out of order (if any). */
  firstUnexpectedIndex?: number;
  /** Reference stroke index expected at the point of failure. */
  expectedNextIndex?: number;
  /** Reference stroke index the unexpected user stroke actually matched. */
  actualMatchedIndex?: number;
}

export class StrokeOrderValidator implements SessionValidator {
  /**
   * Maximum combined endpoint distance for a user stroke to be considered
   * a plausible match for a reference stroke. Beyond this distance the stroke
   * is treated as matching nothing (an extra/unknown stroke).
   */
  private readonly matchThreshold: number;

  constructor(matchThreshold: number = 0.5) {
    this.matchThreshold = matchThreshold;
  }

  validate(input: SessionValidatorInput): StrokeOrderResult {
    const { userStrokes, referenceStrokes } = input;
    const errors: StrokeErrorCode[] = [];

    // Map each user stroke to its best-matching reference stroke index.
    const matchedIndices = userStrokes.map((stroke) =>
      this.findBestReferenceIndex(stroke, referenceStrokes),
    );

    let firstUnexpectedIndex: number | undefined;
    let expectedNextIndex: number | undefined;
    let actualMatchedIndex: number | undefined;

    // Expected sequence is reference indices 0, 1, 2, ... in order.
    for (let i = 0; i < matchedIndices.length; i++) {
      const matched = matchedIndices[i];

      // A stroke that matches nothing is handled by StrokeCountValidator /
      // geometry validators; the order gate only flags sequence violations.
      if (matched === undefined) {
        continue;
      }

      if (matched !== i) {
        firstUnexpectedIndex = i;
        expectedNextIndex = i;
        actualMatchedIndex = matched;
        errors.push('WRONG_ORDER');
        break;
      }
    }

    return {
      errors,
      firstUnexpectedIndex,
      expectedNextIndex,
      actualMatchedIndex,
      metrics: {
        orderCorrect: errors.length === 0 ? 1 : 0,
        matchedStrokes: matchedIndices.filter((index) => index !== undefined).length,
      },
    };
  }

  /**
   * Find the reference stroke index whose start and end anchors are closest
   * to the user stroke endpoints. Returns undefined when no reference stroke
   * is within the match threshold.
   */
  private findBestReferenceIndex(
    userStroke: UserStroke,
    referenceStrokes: readonly { startAnchor: NormalizedPoint; endAnchor: NormalizedPoint }[],
  ): number | undefined {
    const points = userStroke.points;
    if (points.length === 0) {
      return undefined;
    }

    const userStart = points[0]!;
    const userEnd = points[points.length - 1]!;

    let bestIndex: number | undefined;
    let bestDistance = Number.POSITIVE_INFINITY;

    for (let index = 0; index < referenceStrokes.length; index++) {
      const reference = referenceStrokes[index]!;
      const startDistance = distance(userStart, reference.startAnchor);
      const endDistance = distance(userEnd, reference.endAnchor);
      const combined = startDistance + endDistance;

      if (combined < bestDistance) {
        bestDistance = combined;
        bestIndex = index;
      }
    }

    if (bestIndex === undefined || bestDistance > this.matchThreshold) {
      return undefined;
    }

    return bestIndex;
  }
}

function distance(a: NormalizedPoint, b: NormalizedPoint): number {
  const dx = a.x - b.x;
  const dy = a.y - b.y;
  return Math.sqrt(dx * dx + dy * dy);
}
