/**
 * Practice attempt DTOs (PRD section 20.6).
 */

import type { PracticeAttemptSummary, PracticeMode, PracticeResult } from '../domain/types';
import type { AttemptStrokeResult, UserStroke } from '../domain/stroke';

/**
 * POST /practice/attempts request body (PRD section 20.6 example).
 * Sent with an `Idempotency-Key` header matching `idempotencyKey`.
 * `userStrokes` carries raw pointer trajectories for optional server-side
 * re-evaluation (SERVER_EVAL_VERIFY); never persisted.
 */
export interface CreateAttemptRequest {
  idempotencyKey: string;
  characterId: string;
  lessonId?: string;
  mode: PracticeMode;
  datasetVersion: string;
  algorithmVersion: string;
  totalStrokes: number;
  passedStrokes: number;
  mistakeCount: number;
  overallScore: number;
  durationMs: number;
  result: PracticeResult;
  strokeResults: AttemptStrokeResult[];
  userStrokes?: UserStroke[];
}

/** POST /practice/attempts success payload (PRD section 20.6 example). */
export interface CreateAttemptResponse {
  id: string;
  result: PracticeResult;
  overallScore: number;
  /** True when persisted; false when the idempotency key replayed an existing attempt. */
  saved: boolean;
}

/** Query for GET /practice/attempts. */
export interface ListAttemptsQuery {
  characterId?: string;
  lessonId?: string;
  mode?: PracticeMode;
  limit?: number;
  cursor?: string;
}

/** Attempt row in list/history responses. */
export interface PracticeAttemptRecord extends PracticeAttemptSummary {
  id: string;
  /** ISO-8601 UTC. */
  createdAt: string;
  /** F-01: where the pass/fail verdict was produced (SERVER or CLIENT_LOCAL). */
  evaluationSource?: 'SERVER' | 'CLIENT_LOCAL';
}

/** Attempt detail for GET /practice/attempts/:id. */
export interface AttemptDetail extends PracticeAttemptRecord {
  strokeResults: AttemptStrokeResult[];
}

/** GET /practice/characters/:id/history success payload. */
export interface CharacterAttemptHistory {
  characterId: string;
  attempts: PracticeAttemptRecord[];
  /** Best overall score across returned attempts. */
  bestScore: number;
  practiceCount: number;
}
