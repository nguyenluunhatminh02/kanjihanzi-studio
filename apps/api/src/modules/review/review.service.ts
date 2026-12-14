import {
  Injectable,
  Logger,
  NotFoundException,
  BadRequestException,
  ConflictException,
} from '@nestjs/common';
import type {
  ReviewDueItem,
  CompleteReviewResponse,
  ReviewStats,
  ReviewSuggestedAction,
  PageMeta,
  LanguageCode,
  ScriptVariant,
  ReviewOutcome,
} from '@kanjihanzi/shared';
import { ReviewRepository } from './review.repository';
import { ReviewScheduler } from './review.scheduler';
import { PrismaService } from '../../prisma/prisma.service';

/** Default page size for review queue (PRD section 20.10). */
const DEFAULT_LIMIT = 20;
const MAX_LIMIT = 100;

/**
 * Payload for GET /review/due-count — lightweight counter for the
 * dashboard daily obligation UI (no scheduling aggregates).
 * `streak` stays optional until consecutive-day streak tracking exists.
 */
export interface ReviewDueCount {
  due: number;
  streak?: number;
}

/**
 * Review service (PRD sections 18.3, 20.8, 24.3-24.4).
 * Orchestrates spaced repetition scheduling and review management.
 */
@Injectable()
export class ReviewService {
  private readonly logger = new Logger(ReviewService.name);

  constructor(
    private repository: ReviewRepository,
    private scheduler: ReviewScheduler,
    private prisma: PrismaService,
  ) {}

  /**
   * Get due review items for a user (PRD section 20.8, 24.4).
   * Prioritization: overdue, repeated fails, low mastery, stale.
   */
  async listDueReviews(
    userId: string,
    query: {
      language?: string;
      limit?: number;
      cursor?: string;
    },
  ): Promise<{ data: ReviewDueItem[]; page: PageMeta }> {
    const limit = Math.min(Math.max(query.limit ?? DEFAULT_LIMIT, 1), MAX_LIMIT);
    const cursor = query.cursor ? this.decodeCursor(query.cursor) : undefined;

    const { schedules, nextCursor } = await this.repository.findDueSchedules({
      userId,
      language: query.language,
      limit,
      cursor,
    });

    // Batch-load mastery scores for the page (one query, no N+1).
    const characterIds = schedules.map((schedule) => schedule.characterId);
    const progressRows = await this.repository.getProgressForCharacters(userId, characterIds);
    const masteryByCharacter = new Map(
      progressRows.map((row) => [row.characterId, Number(row.masteryScore)]),
    );

    const dueItems: ReviewDueItem[] = schedules.map((schedule) => {
      const suggestedAction = this.determineSuggestedAction(
        schedule,
        masteryByCharacter.get(schedule.characterId) ?? 0,
      );

      return {
        characterId: schedule.character.id,
        glyph: schedule.character.glyph,
        language: schedule.character.languageCode as LanguageCode,
        scriptVariant: schedule.character.scriptVariant as ScriptVariant,
        strokeCount: schedule.character.strokeCount,
        meanings: schedule.character.meanings.map((m) => m.meaning),
        dueAt: schedule.nextReviewAt.toISOString(),
        intervalDays: schedule.intervalDays,
        suggestedAction,
      };
    });

    return {
      data: dueItems,
      page: {
        limit,
        nextCursor: nextCursor ? this.encodeCursor(nextCursor) : null,
      },
    };
  }

  /**
   * Count review items due now for a user (dashboard daily obligation).
   * Same source of truth as GET /review/stats.dueCount, without the extra
   * aggregates, so the dashboard can poll it cheaply.
   */
  async getDueCount(userId: string): Promise<ReviewDueCount> {
    const due = await this.repository.countDue(userId);
    return { due };
  }

  /**
   * Complete a review and update schedule (PRD section 20.8, 24.3).
   * Wrapped in a transaction to prevent concurrent double-completions.
   */
  async completeReview(
    userId: string,
    characterId: string,
    outcome: string,
  ): Promise<CompleteReviewResponse> {
    const validOutcomes = ['FAILED', 'DIFFICULT', 'GOOD', 'EASY'];
    if (!validOutcomes.includes(outcome)) {
      throw new BadRequestException({
        code: 'INVALID_REVIEW_OUTCOME',
        message: `Invalid review outcome: ${outcome}`,
      });
    }

    return this.prisma.$transaction(async (tx) => {
      const currentSchedule = await tx.reviewSchedule.findUnique({
        where: { userId_characterId: { userId, characterId } },
        select: {
          id: true,
          nextReviewAt: true,
          intervalDays: true,
          easeFactor: true,
          repetitionCount: true,
          lapseCount: true,
        },
      });

      if (!currentSchedule) {
        throw new NotFoundException({
          code: 'REVIEW_ITEM_NOT_FOUND',
          message: 'Review schedule not found for this character',
        });
      }

      const now = new Date();
      if (currentSchedule.nextReviewAt > now) {
        throw new ConflictException({
          code: 'REVIEW_NOT_DUE',
          message: 'This review is not yet due',
        });
      }

      const nextSchedule = this.scheduler.calculateNextSchedule({
        outcome: outcome as ReviewOutcome,
        currentInterval: currentSchedule.intervalDays,
        currentEaseFactor: Number(currentSchedule.easeFactor),
        repetitionCount: currentSchedule.repetitionCount,
        lapseCount: currentSchedule.lapseCount,
      });

      await tx.reviewSchedule.update({
        where: { userId_characterId: { userId, characterId } },
        data: {
          nextReviewAt: nextSchedule.nextReviewAt,
          intervalDays: nextSchedule.intervalDays,
          easeFactor: nextSchedule.easeFactor,
          repetitionCount: nextSchedule.repetitionCount,
          lapseCount: nextSchedule.lapseCount,
        },
      });

      this.logger.log(
        `Completed review for user ${userId} character ${characterId} outcome=${outcome} nextReview=${nextSchedule.nextReviewAt.toISOString()}`,
      );

      return {
        characterId,
        outcome: outcome as ReviewOutcome,
        nextReviewAt: nextSchedule.nextReviewAt.toISOString(),
        intervalDays: nextSchedule.intervalDays,
      };
    });
  }

  /**
   * Get review statistics for a user (PRD section 20.8).
   */
  async getReviewStats(userId: string): Promise<ReviewStats> {
    const [dueCount, scheduledCount, reviewedLast7Days, averageInterval] = await Promise.all([
      this.repository.countDue(userId),
      this.repository.countScheduled(userId),
      this.repository.countReviewedLast7Days(userId),
      this.repository.calculateAverageInterval(userId),
    ]);

    return {
      dueCount,
      scheduledCount,
      reviewedLast7Days,
      averageIntervalDays: averageInterval ?? undefined,
    };
  }

  /**
   * Determine suggested action based on schedule and mastery (PRD section 20.8).
   */
  private determineSuggestedAction(
    schedule: { lapseCount: number },
    masteryScore: number,
  ): ReviewSuggestedAction {
    // High lapse count suggests focus on mistakes
    if (schedule.lapseCount >= 3) {
      return 'FOCUS_MISTAKES';
    }

    // Low mastery suggests practice
    if (masteryScore < 60) {
      return 'PRACTICE';
    }

    // Default to review
    return 'REVIEW';
  }

  private encodeCursor(cursor: { nextReviewAt: Date; id: string }): string {
    return Buffer.from(
      JSON.stringify({
        nextReviewAt: cursor.nextReviewAt.toISOString(),
        id: cursor.id,
      }),
    ).toString('base64url');
  }

  private decodeCursor(encoded: string): { nextReviewAt: Date; id: string } {
    try {
      const decoded = Buffer.from(encoded, 'base64url').toString('utf-8');
      const parsed = JSON.parse(decoded);
      return {
        nextReviewAt: new Date(parsed.nextReviewAt),
        id: parsed.id,
      };
    } catch {
      throw new BadRequestException({
        code: 'VALIDATION_ERROR',
        message: 'Invalid cursor',
      });
    }
  }
}
