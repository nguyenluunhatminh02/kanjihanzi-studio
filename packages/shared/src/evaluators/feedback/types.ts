/**
 * Feedback types (PRD section 17.10).
 *
 * A StrokeFeedback is a StrokeEvaluation plus the readable English
 * explanation shown to the learner. AttemptFeedback carries the overall
 * message together with the per-stroke feedback list.
 */

import type { StrokeEvaluation } from '../../domain/stroke';

/** Per-stroke evaluation plus its readable feedback string (PRD 17.10). */
export interface StrokeFeedback extends StrokeEvaluation {
  /** Human-readable explanation of this stroke's result (English). */
  feedback: string;
}

/** Context that personalizes a stroke feedback message. */
export interface StrokeFeedbackContext {
  /** 1-based stroke number, used in order-related messages. */
  strokeNumber?: number;
  /** 1-based number of the stroke that was expected next (WRONG_ORDER). */
  expectedNextNumber?: number;
  /** True when the reference stroke was never drawn by the learner. */
  missing?: boolean;
}

/** Inputs required to compose the overall attempt message. */
export interface AttemptFeedbackInput {
  /** Final practice result. */
  result: 'PASSED' | 'NEEDS_IMPROVEMENT' | 'INCOMPLETE';
  /** Number of reference strokes. */
  totalStrokes: number;
  /** Number of reference strokes that passed. */
  passedStrokes: number;
  /** Number of strokes the learner actually drew. */
  userStrokeCount: number;
  /** Number of reference strokes the learner never drew. */
  missingStrokes: number;
  /** Number of learner strokes that matched no reference stroke. */
  extraStrokes: number;
  /** Stroke-order gate outcome. */
  order: {
    correct: boolean;
    /** 0-based reference index expected at the failure point, if any. */
    expectedNextIndex?: number;
  };
  /** 0-based index of the first failing reference stroke, -1 when none. */
  firstFailedStrokeIndex: number;
}
