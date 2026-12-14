/**
 * StrokeCountValidator — validates that the number of user strokes matches the reference.
 *
 * This is a session-level validator that checks stroke count before per-stroke evaluation.
 * If counts don't match, it returns appropriate error codes.
 */

import type { StrokeErrorCode } from '../../domain/stroke';
import type { SessionValidator, SessionValidatorInput, ValidatorResult } from '../types';

export class StrokeCountValidator implements SessionValidator {
  validate(input: SessionValidatorInput): ValidatorResult {
    const { userStrokes, referenceStrokes } = input;
    const errors: StrokeErrorCode[] = [];

    const userCount = userStrokes.length;
    const referenceCount = referenceStrokes.length;

    if (userCount < referenceCount) {
      // User drew fewer strokes than expected
      errors.push('STROKE_TOO_SHORT');
    } else if (userCount > referenceCount) {
      // User drew more strokes than expected
      errors.push('STROKE_TOO_LONG');
    }

    return {
      errors,
      metrics: {
        userStrokeCount: userCount,
        referenceStrokeCount: referenceCount,
        countMatch: userCount === referenceCount ? 1 : 0,
      },
    };
  }
}
