/**
 * Readable feedback strings for stroke evaluation (PRD section 17.10).
 *
 * Every StrokeErrorCode maps to a concrete English message that tells the
 * learner what went wrong and what to do next. Messages avoid blame and
 * avoid claiming more than the geometry actually measures (PRD 14.1:
 * "No false precision").
 *
 * When a stroke has several errors, the most actionable message wins via
 * ERROR_PRIORITY; remaining codes can be surfaced separately by the UI.
 */

import type { StrokeErrorCode } from '@kanjihanzi/shared';
import type { AttemptFeedbackInput, StrokeFeedbackContext } from './types';
import { STROKE_ERROR_TIPS, getStrokeErrorTip } from '../../feedback/errorCopy';

/**
 * Message for each evaluation error code (PRD section 17.10).
 * All strings are English per the repository language rule.
 *
 * @deprecated Use STROKE_ERROR_TIPS from errorCopy.ts instead.
 * Kept for backward compatibility.
 */
export const STROKE_ERROR_MESSAGES: Record<StrokeErrorCode, string> = STROKE_ERROR_TIPS;

/**
 * Order in which errors are surfaced when a stroke reports several.
 * Order and direction failures are the most structural, endpoint issues
 * come next, then length/coverage, and pure shape deviation last.
 */
export const ERROR_PRIORITY: readonly StrokeErrorCode[] = [
  'WRONG_ORDER',
  'WRONG_DIRECTION',
  'START_POINT_MISMATCH',
  'END_POINT_MISMATCH',
  'STROKE_TOO_SHORT',
  'STROKE_TOO_LONG',
  'INSUFFICIENT_COVERAGE',
  'SHAPE_MISMATCH',
];

/** Feedback shown when a stroke has no errors. */
export const PASS_FEEDBACK = 'This stroke looks good.';

/** Feedback for a reference stroke the learner never drew. */
export const MISSING_STROKE_FEEDBACK = 'This stroke is missing. Draw it to complete the character.';

/**
 * Pick the highest-priority error from a stroke's error list.
 * Returns undefined for an empty list.
 */
export function primaryError(errors: readonly StrokeErrorCode[]): StrokeErrorCode | undefined {
  for (const code of ERROR_PRIORITY) {
    if (errors.includes(code)) {
      return code;
    }
  }
  // Unknown codes (should not happen) fall back to the first entry.
  return errors[0];
}

/**
 * Compose the readable feedback string for a single stroke.
 *
 * - Missing stroke: dedicated message regardless of error codes.
 * - No errors: PASS_FEEDBACK.
 * - Otherwise: teachable tip from errorCopy, enriched with stroke context.
 */
export function formatStrokeFeedback(
  errors: readonly StrokeErrorCode[],
  context: StrokeFeedbackContext = {},
): string {
  if (context.missing) {
    return MISSING_STROKE_FEEDBACK;
  }

  if (errors.length === 0) {
    return PASS_FEEDBACK;
  }

  const primary = primaryError(errors);
  if (primary === undefined) {
    return PASS_FEEDBACK;
  }

  return getStrokeErrorTip(primary, {
    strokeNumber: context.strokeNumber,
    expectedNextNumber: context.expectedNextNumber,
  });
}

/**
 * Compose the overall attempt message shown after evaluation (PRD 17.11).
 *
 * Priority: incomplete attempt > wrong order > count mismatch >
 * partial pass > full pass.
 */
export function formatAttemptFeedback(input: AttemptFeedbackInput): string {
  const {
    result,
    totalStrokes,
    passedStrokes,
    userStrokeCount,
    missingStrokes,
    extraStrokes,
    order,
    firstFailedStrokeIndex,
  } = input;

  if (result === 'INCOMPLETE' || userStrokeCount === 0) {
    if (userStrokeCount === 0) {
      return 'Nothing was drawn yet. Write each stroke of the character in order.';
    }
    return (
      `You drew ${userStrokeCount} of ${totalStrokes} strokes. ` +
      `Missing ${missingStrokes === 1 ? 'stroke' : `${missingStrokes} strokes`} — ` +
      `finish the character to see a full result.`
    );
  }

  if (!order.correct && order.expectedNextIndex !== undefined) {
    return (
      `Stroke order needs attention: stroke ${order.expectedNextIndex + 1} ` +
      `should come next. Redraw the character following the numbered sequence.`
    );
  }

  if (extraStrokes > 0) {
    return (
      `You drew ${userStrokeCount} strokes but the character has ${totalStrokes}. ` +
      `Remove the extra ${extraStrokes === 1 ? 'stroke' : 'strokes'} and try again.`
    );
  }

  if (passedStrokes === totalStrokes) {
    return `All ${totalStrokes} ${totalStrokes === 1 ? 'stroke' : 'strokes'} passed. Nice work!`;
  }

  const failedNumber = firstFailedStrokeIndex >= 0 ? firstFailedStrokeIndex + 1 : 1;
  return (
    `${passedStrokes} of ${totalStrokes} ` +
    `${totalStrokes === 1 ? 'stroke' : 'strokes'} passed. ` +
    `Focus on stroke ${failedNumber} and try again.`
  );
}
