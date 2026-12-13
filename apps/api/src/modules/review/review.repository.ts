import { Injectable } from '@nestjs/common';
import { PrismaService } from '../../prisma/prisma.service';
import type { Prisma } from '@prisma/client';

/**
 * Repository for review persistence (PRD sections 19.2, 20.8, 24.3).
 * Owns review_schedules table and related queries.
 */
@Injectable()
export class ReviewRepository {
  constructor(private prisma: PrismaService) {}

  /**
   * Find due review schedules for a user (PRD section 20.8, 24.4).
   * Prioritization: overdue, repeated fails, low mastery, stale.
   */
  async findDueSchedules(params: {
    userId: string;
    language?: string;
    limit: number;
    cursor?: { nextReviewAt: Date; id: string };
  }) {
    const now = new Date();

    const where: Prisma.ReviewScheduleWhereInput = {
      userId: params.userId,
      nextReviewAt: { lte: now },
    };

    if (params.language) {
      where.character = {
        languageCode: params.language,
      };
    }

    if (params.cursor) {
      where.OR = [
        { nextReviewAt: { lt: params.cursor.nextReviewAt } },
        {
          nextReviewAt: params.cursor.nextReviewAt,
          id: { lt: params.cursor.id },
        },
      ];
    }

    // Priority ordering (PRD 24.4):
    // 1. Overdue (most overdue first)
    // 2. Repeated failed attempts (lapseCount desc)
    // 3. Low mastery score (join with user_character_progress)
    // 4. Stale (lastPracticedAt asc)
    const rows = await this.prisma.reviewSchedule.findMany({
      where,
      orderBy: [
        { nextReviewAt: 'asc' }, // Most overdue first
        { lapseCount: 'desc' }, // Repeated fails
        { repetitionCount: 'asc' }, // Low mastery indicator
      ],
      take: params.limit + 1,
      select: {
        id: true,
        characterId: true,
        nextReviewAt: true,
        intervalDays: true,
        lapseCount: true,
        repetitionCount: true,
        character: {
          select: {
            id: true,
            glyph: true,
            languageCode: true,
            scriptVariant: true,
            strokeCount: true,
            meanings: {
              take: 1,
              select: { meaning: true },
            },
          },
        },
      },
    });

    const hasMore = rows.length > params.limit;
    const schedules = hasMore ? rows.slice(0, params.limit) : rows;
    const last = schedules[schedules.length - 1];
    const nextCursor =
      hasMore && last
        ? { nextReviewAt: last.nextReviewAt, id: last.id }
        : null;

    return { schedules, nextCursor };
  }

  /**
   * Get review schedule for a specific user and character.
   */
  async findSchedule(userId: string, characterId: string) {
    return this.prisma.reviewSchedule.findUnique({
      where: {
        userId_characterId: { userId, characterId },
      },
      select: {
        id: true,
        userId: true,
        characterId: true,
        nextReviewAt: true,
        intervalDays: true,
        easeFactor: true,
        repetitionCount: true,
        lapseCount: true,
      },
    });
  }

  /**
   * Create or update review schedule after a review completion (PRD 24.3).
   */
  async upsertSchedule(params: {
    userId: string;
    characterId: string;
    nextReviewAt: Date;
    intervalDays: number;
    easeFactor: number;
    repetitionCount: number;
    lapseCount: number;
  }) {
    return this.prisma.reviewSchedule.upsert({
      where: {
        userId_characterId: {
          userId: params.userId,
          characterId: params.characterId,
        },
      },
      update: {
        nextReviewAt: params.nextReviewAt,
        intervalDays: params.intervalDays,
        easeFactor: params.easeFactor,
        repetitionCount: params.repetitionCount,
        lapseCount: params.lapseCount,
      },
      create: params,
    });
  }

  /**
   * Count due reviews for a user.
   */
  async countDue(userId: string) {
    const now = new Date();
    return this.prisma.reviewSchedule.count({
      where: {
        userId,
        nextReviewAt: { lte: now },
      },
    });
  }

  /**
   * Count total scheduled reviews for a user.
   */
  async countScheduled(userId: string) {
    return this.prisma.reviewSchedule.count({
      where: { userId },
    });
  }

  /**
   * Count reviews completed in the last 7 days.
   */
  async countReviewedLast7Days(userId: string) {
    const sevenDaysAgo = new Date();
    sevenDaysAgo.setDate(sevenDaysAgo.getDate() - 7);

    return this.prisma.reviewSchedule.count({
      where: {
        userId,
        updatedAt: { gte: sevenDaysAgo },
      },
    });
  }

  /**
   * Calculate average interval across scheduled reviews.
   */
  async calculateAverageInterval(userId: string) {
    const result = await this.prisma.reviewSchedule.aggregate({
      where: { userId },
      _avg: {
        intervalDays: true,
      },
    });

    return result._avg.intervalDays;
  }

  /**
   * Get user character progress for mastery score lookup.
   */
  async getUserCharacterProgress(userId: string, characterId: string) {
    return this.prisma.userCharacterProgress.findUnique({
      where: {
        userId_characterId: { userId, characterId },
      },
      select: {
        masteryScore: true,
        lastPracticedAt: true,
      },
    });
  }

  /**
   * Batch-load mastery scores for a set of characters (avoids N+1 when
   * building a review due page).
   */
  async getProgressForCharacters(userId: string, characterIds: string[]) {
    if (characterIds.length === 0) return [];
    return this.prisma.userCharacterProgress.findMany({
      where: {
        userId,
        characterId: { in: characterIds },
      },
      select: {
        characterId: true,
        masteryScore: true,
        lastPracticedAt: true,
      },
    });
  }
}
