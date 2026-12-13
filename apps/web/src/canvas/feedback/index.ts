/**
 * Feedback module — readable English messages for stroke evaluation
 * (PRD sections 17.8, 17.10, 17.11).
 *
 * Implementation lives under ../evaluators/feedback; this barrel keeps the
 * shorter canvas/feedback import path working for UI consumers.
 */

export {
  ERROR_PRIORITY,
  MISSING_STROKE_FEEDBACK,
  PASS_FEEDBACK,
  STROKE_ERROR_MESSAGES,
  formatAttemptFeedback,
  formatStrokeFeedback,
  primaryError,
} from '../evaluators/feedback';

export type {
  AttemptFeedbackInput,
  StrokeFeedback,
  StrokeFeedbackContext,
} from '../evaluators/feedback';

export { STROKE_ERROR_TIPS, getStrokeErrorTip } from './errorCopy';
export type { StrokeErrorTipContext } from './errorCopy';
