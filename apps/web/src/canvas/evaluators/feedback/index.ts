/**
 * Feedback module — readable English messages for stroke evaluation
 * (PRD sections 17.8, 17.10, 17.11).
 */

export {
  ERROR_PRIORITY,
  MISSING_STROKE_FEEDBACK,
  PASS_FEEDBACK,
  STROKE_ERROR_MESSAGES,
  formatAttemptFeedback,
  formatStrokeFeedback,
  primaryError,
} from "./messages";

export type {
  AttemptFeedbackInput,
  StrokeFeedback,
  StrokeFeedbackContext,
} from "./types";
