/**
 * Evaluation validator types and interfaces.
 * TODO: Import core types from @kanjihanzi/shared when package is fully integrated.
 */

import type {
  NormalizedPoint,
  ReferenceStroke,
  StrokeErrorCode,
  UserStroke,
} from '@kanjihanzi/shared';

/** Input for per-stroke validators. */
export interface StrokeValidatorInput {
  /** The user stroke being evaluated. */
  userStroke: UserStroke;
  /** The expected reference stroke. */
  referenceStroke: ReferenceStroke;
  /** Normalized user points (cleaned and resampled). */
  normalizedUserPoints: NormalizedPoint[];
}

/** Input for session-level validators. */
export interface SessionValidatorInput {
  /** All user strokes in the attempt. */
  userStrokes: UserStroke[];
  /** All reference strokes for the character. */
  referenceStrokes: ReferenceStroke[];
}

/** Result from a validator. */
export interface ValidatorResult {
  /** Error codes produced by this validator. */
  errors: StrokeErrorCode[];
  /** Optional numeric metrics for scoring. */
  metrics?: Record<string, number>;
}

/** Interface for per-stroke validators. */
export interface StrokeValidator {
  validate(input: StrokeValidatorInput): ValidatorResult;
}

/** Interface for session-level validators. */
export interface SessionValidator {
  validate(input: SessionValidatorInput): ValidatorResult;
}
