/**
 * Canvas evaluation engine — PRD section 17.2 pipeline entry point.
 *
 * The implementation now lives in `@kanjihanzi/shared`
 * (`packages/shared/src/evaluators/`) so the API can re-run the exact same
 * evaluation server-side (SERVER_EVAL_VERIFY). This module re-exports the
 * public surface for backward compatibility with existing canvas imports.
 *
 * Public entry point: evaluateAttempt(userStrokes, strokeData, options).
 */

export {
  evaluateAttempt,
  type EvaluateAttemptOptions,
  type OrderGateResult,
  type AttemptEvaluation,
} from '@kanjihanzi/shared';

// Validator types, validator classes and feedback helpers previously
// exported from this barrel (`export * from './types' | './validators' |
// './feedback'`).
export {
  type StrokeValidatorInput,
  type SessionValidatorInput,
  type ValidatorResult,
  type StrokeValidator,
  type SessionValidator,
  StrokeCountValidator,
  StrokeOrderValidator,
  type StrokeOrderResult,
  DirectionValidator,
  EndpointMatcher,
  LengthValidator,
  CoverageValidator,
  ERROR_PRIORITY,
  MISSING_STROKE_FEEDBACK,
  PASS_FEEDBACK,
  STROKE_ERROR_MESSAGES,
  formatAttemptFeedback,
  formatStrokeFeedback,
  primaryError,
  type AttemptFeedbackInput,
  type StrokeFeedback,
  type StrokeFeedbackContext,
} from '@kanjihanzi/shared';
