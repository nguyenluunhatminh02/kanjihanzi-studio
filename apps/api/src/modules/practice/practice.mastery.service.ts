import { Injectable } from '@nestjs/common';
import type { ProgressStatus } from '@prisma/client';

/** Window of recent completed attempts inspected by the mastery rule. */
const MASTERY_WINDOW = 3;

/** Threshold helpers resolved from environment with PRD defaults. */
function envInt(name: string, fallback: number): number {
  const raw = process.env[name];
  if (!raw) return fallback;
  const value = Number.parseInt(raw, 10);
  return Number.isFinite(value) ? value : fallback;
}

export interface MasteryAttemptSnapshot {
  result: 'PASSED' | 'NEEDS_IMPROVEMENT';
  overallScore: number;
  /** Error codes of failed strokes in this attempt. */
  failedErrorCodes: string[];
}

export interface MasteryOutcome {
  status: ProgressStatus;
  masteryScore: number;
}

/**
 * Mastery rules (PRD section 24.2) — configurable MVP hypothesis:
 * - at least MASTERY_MIN_ATTEMPTS completed attempts (configurable, default 3)
 * - at least MASTERY_MIN_RECENT_PASSES recent passing attempts (default 2)
 * - average of the last three eligible scores >= MASTERY_SCORE_THRESHOLD (default 70)
 * - no unresolved stroke-order failure (WRONG_ORDER) in the latest attempt
 *
 * Status transitions:
 * - NEW: no completed attempts yet (should not occur after first save)
 * - LEARNING: practicing but not meeting mastery
 * - REVIEW: latest completed attempt needs improvement
 * - MASTERED: all mastery conditions satisfied (sticky)
 */
@Injectable()
export class PracticeMasteryService {
  private readonly minAttempts = envInt('MASTERY_MIN_ATTEMPTS', 3);
  private readonly minRecentPasses = envInt('MASTERY_MIN_RECENT_PASSES', 2);
  private readonly scoreThreshold = envInt('MASTERY_SCORE_THRESHOLD', 70);

  /**
   * Compute the next progress status and mastery score from the recent window.
   * `snapshots` must be ordered newest-first and contain completed attempts only.
   */
  compute(snapshots: MasteryAttemptSnapshot[]): MasteryOutcome {
    if (snapshots.length === 0) {
      return { status: 'LEARNING', masteryScore: 0 };
    }

    const window = snapshots.slice(0, MASTERY_WINDOW);
    const masteryScore = this.average(
      window.map((attempt) => attempt.overallScore),
    );

    const totalCompleted = snapshots.length;
    const recentPasses = snapshots
      .slice(0, MASTERY_WINDOW)
      .filter((attempt) => attempt.result === 'PASSED').length;
    const latestHasOrderFailure = (snapshots[0]?.failedErrorCodes ?? []).includes(
      'WRONG_ORDER',
    );

    const mastered =
      totalCompleted >= this.minAttempts &&
      recentPasses >= this.minRecentPasses &&
      masteryScore >= this.scoreThreshold &&
      !latestHasOrderFailure;

    if (mastered) {
      return { status: 'MASTERED', masteryScore };
    }

    // Once mastered, stay mastered until product rules say otherwise (PRD 24.1).
    // Callers pass prior status via snapshots length only; sticky behavior is
    // handled in the service by not downgrading an existing MASTERED row unless
    // stroke-order failure reappears in the latest attempt.
    const latestFailed = snapshots[0]?.result === 'NEEDS_IMPROVEMENT';
    if (latestFailed || latestHasOrderFailure) {
      return { status: 'REVIEW', masteryScore };
    }

    return { status: 'LEARNING', masteryScore };
  }

  /**
   * Preserve MASTERED when already mastered and the new attempt does not
   * reintroduce a stroke-order failure (PRD 24.1: mastered is sticky).
   */
  preserveMastered(
    outcome: MasteryOutcome,
    priorStatus: ProgressStatus | undefined,
    latest: MasteryAttemptSnapshot,
  ): MasteryOutcome {
    if (
      priorStatus === 'MASTERED' &&
      outcome.status !== 'MASTERED' &&
      !latest.failedErrorCodes.includes('WRONG_ORDER')
    ) {
      return { ...outcome, status: 'MASTERED' };
    }
    return outcome;
  }

  private average(values: number[]): number {
    if (values.length === 0) return 0;
    const sum = values.reduce((acc, value) => acc + value, 0);
    return Math.round((sum / values.length) * 100) / 100;
  }
}