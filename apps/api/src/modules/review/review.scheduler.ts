import { Injectable } from '@nestjs/common';
import type { ReviewOutcome } from '@kanjihanzi/shared';

/**
 * Algorithm version for review scheduling (PRD section 24.3).
 * Allows scheduling behavior to change without corrupting prior history.
 */
export const REVIEW_ALGORITHM_VERSION = '1.0.0';

/**
 * Review scheduling parameters (PRD section 24.3).
 * Simplified interval model for MVP.
 */
const BASE_INTERVALS: Record<ReviewOutcome, number> = {
  FAILED: 0, // Same day or next day
  DIFFICULT: 1,
  GOOD: 3,
  EASY: 7,
};

/**
 * Minimum ease factor to prevent intervals from growing too slowly.
 */
const MIN_EASE_FACTOR = 1.3;

/**
 * Maximum ease factor to prevent unbounded interval growth.
 */
const MAX_EASE_FACTOR = 2.8;

/**
 * Maximum interval in days to prevent items from being scheduled years out.
 */
const MAX_INTERVAL_DAYS = 365;

/**
 * Default starting ease factor.
 */
const DEFAULT_EASE_FACTOR = 2.5;

/**
 * Review scheduler implementing spaced repetition algorithm (PRD section 24.3).
 * Calculates next review date and interval based on outcome.
 */
@Injectable()
export class ReviewScheduler {
  /**
   * Calculate next review schedule after a review completion.
   * Implements simplified SM-2-like algorithm for MVP.
   */
  calculateNextSchedule(params: {
    outcome: ReviewOutcome;
    currentInterval: number;
    currentEaseFactor: number;
    repetitionCount: number;
    lapseCount: number;
  }): {
    nextReviewAt: Date;
    intervalDays: number;
    easeFactor: number;
    repetitionCount: number;
    lapseCount: number;
  } {
    const { outcome, currentInterval, currentEaseFactor, repetitionCount, lapseCount } = params;

    let newInterval: number;
    let newEaseFactor = currentEaseFactor;
    let newRepetitionCount = repetitionCount;
    let newLapseCount = lapseCount;

    switch (outcome) {
      case 'FAILED':
        // Reset progress, schedule for same day or next day
        newInterval = BASE_INTERVALS.FAILED;
        newRepetitionCount = 0;
        newLapseCount = lapseCount + 1;
        // Reduce ease factor on failure
        newEaseFactor = Math.max(MIN_EASE_FACTOR, currentEaseFactor - 0.2);
        break;

      case 'DIFFICULT':
        // Short interval, maintain progress
        newInterval = BASE_INTERVALS.DIFFICULT;
        newRepetitionCount = repetitionCount + 1;
        // Slightly reduce ease factor
        newEaseFactor = Math.max(MIN_EASE_FACTOR, currentEaseFactor - 0.15);
        break;

      case 'GOOD':
        // Standard interval progression
        newInterval = this.calculateProgressedInterval(
          currentInterval,
          currentEaseFactor,
          BASE_INTERVALS.GOOD,
        );
        newRepetitionCount = repetitionCount + 1;
        break;

      case 'EASY':
        // Longer interval progression
        newInterval = this.calculateProgressedInterval(
          currentInterval,
          currentEaseFactor,
          BASE_INTERVALS.EASY,
        );
        newRepetitionCount = repetitionCount + 1;
        // Increase ease factor on easy (capped)
        newEaseFactor = Math.min(MAX_EASE_FACTOR, currentEaseFactor + 0.1);
        break;
    }

    // Calculate next review date
    const nextReviewAt = new Date();
    if (newInterval === 0) {
      // Same day: schedule for 4 hours from now
      nextReviewAt.setHours(nextReviewAt.getHours() + 4);
    } else {
      nextReviewAt.setDate(nextReviewAt.getDate() + newInterval);
    }

    return {
      nextReviewAt,
      intervalDays: newInterval,
      easeFactor: newEaseFactor,
      repetitionCount: newRepetitionCount,
      lapseCount: newLapseCount,
    };
  }

  /**
   * Calculate progressed interval based on current interval and ease factor.
   * Uses simplified exponential growth model with a hard ceiling.
   */
  private calculateProgressedInterval(
    currentInterval: number,
    easeFactor: number,
    baseInterval: number,
  ): number {
    if (currentInterval === 0) {
      return baseInterval;
    }

    const progressed = Math.round(currentInterval * easeFactor);
    return Math.min(MAX_INTERVAL_DAYS, Math.max(baseInterval, progressed));
  }

  /**
   * Get default ease factor for new schedules.
   */
  getDefaultEaseFactor(): number {
    return DEFAULT_EASE_FACTOR;
  }

  /**
   * Get algorithm version for tracking.
   */
  getAlgorithmVersion(): string {
    return REVIEW_ALGORITHM_VERSION;
  }
}
