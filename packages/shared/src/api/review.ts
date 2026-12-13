/**
 * Review DTOs (PRD sections 20.8, 24.3–24.4).
 */

import type {
  LanguageCode,
  ReviewOutcome,
  ReviewSuggestedAction,
  ScriptVariant,
} from "../domain/types";

/** One due character returned by GET /review/due (PRD section 20.8). */
export interface ReviewDueItem {
  characterId: string;
  glyph: string;
  language: LanguageCode;
  scriptVariant: ScriptVariant;
  strokeCount: number;
  meanings: string[];
  /** ISO-8601 UTC. */
  dueAt: string;
  /** Current spacing interval in days. */
  intervalDays: number;
  suggestedAction: ReviewSuggestedAction;
}

/** Query for GET /review/due. */
export interface ListReviewDueQuery {
  language?: LanguageCode;
  limit?: number;
  cursor?: string;
}

/** POST /review/complete request body. */
export interface CompleteReviewRequest {
  characterId: string;
  outcome: ReviewOutcome;
}

/** POST /review/complete success payload. */
export interface CompleteReviewResponse {
  characterId: string;
  outcome: ReviewOutcome;
  /** ISO-8601 UTC. */
  nextReviewAt: string;
  intervalDays: number;
}

/** GET /review/stats success payload. */
export interface ReviewStats {
  dueCount: number;
  /** Total characters with an active review schedule. */
  scheduledCount: number;
  /** Reviews completed in the last 7 days. */
  reviewedLast7Days: number;
  /** Average current interval across scheduled reviews, when computable. */
  averageIntervalDays?: number;
}
