/**
 * Review queue feature types (PRD sections 20.8, 24.3–24.4).
 */

import type {
  LanguageCode,
  ReviewDueItem,
  ReviewOutcome,
  ReviewSuggestedAction,
} from '@kanjihanzi/shared';

/**
 * Language filter for the due queue.
 * PRD 24.4 requires language-specific filters so one track cannot
 * completely crowd out the other in mixed review sessions.
 */
export type ReviewLanguageFilter = 'all' | LanguageCode;

/** Lifecycle of a review session started from the queue. */
export type ReviewSessionStatus = 'idle' | 'active' | 'finished';

/** A single item successfully completed via POST /review/complete. */
export interface ReviewSessionItemResult {
  item: ReviewDueItem;
  outcome: ReviewOutcome;
  /** Interval scheduled by the API after this outcome (days). */
  intervalDays: number;
  /** ISO-8601 UTC timestamp of the next due date. */
  nextReviewAt: string;
}

/** Human-readable label for a suggested action badge. */
export const SUGGESTED_ACTION_LABELS: Record<ReviewSuggestedAction, string> = {
  PRACTICE: 'Practice first',
  REVIEW: 'Review',
  FOCUS_MISTAKES: 'Focus on mistakes',
};

/** Badge variant used for each suggested action. */
export const SUGGESTED_ACTION_VARIANTS: Record<
  ReviewSuggestedAction,
  'outline' | 'default' | 'warning'
> = {
  PRACTICE: 'outline',
  REVIEW: 'default',
  FOCUS_MISTAKES: 'warning',
};

/**
 * Review outcome options with their MVP interval hints (PRD section 24.3).
 * These are self-assessment buttons the learner presses after writing.
 */
export interface ReviewOutcomeOption {
  outcome: ReviewOutcome;
  label: string;
  /** What the scheduler will do next, shown under the label. */
  hint: string;
}

export const REVIEW_OUTCOME_OPTIONS: readonly ReviewOutcomeOption[] = [
  { outcome: 'FAILED', label: 'Again', hint: 'Due today or tomorrow' },
  { outcome: 'DIFFICULT', label: 'Difficult', hint: 'Next in 1 day' },
  { outcome: 'GOOD', label: 'Good', hint: 'Next in 3 days' },
  { outcome: 'EASY', label: 'Easy', hint: 'Next in 7 days' },
] as const;
