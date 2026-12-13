import { Injectable } from '@nestjs/common';
import { Prisma, ProgressStatus } from '@prisma/client';
import { PrismaService } from '../../prisma/prisma.service';

/**
 * Repository for progress persistence (PRD sections 19.2, 20.7, 23.3).
 * Owns user_character_progress, user_lesson_completions, review_schedules
 * aggregates and progress_sync_records (guest merge dedup).
 */
@Injectable()
export class ProgressRepository {
  constructor(private prisma: PrismaService) {}

  // ---------------------------------------------------------------------------
  // Summary aggregates (PRD 20.7)
  // ---------------------------------------------------------------------------

  /** Published lesson count for a language (level -> track -> language join). */
  async countPublishedLessons(languageCode: 'ja' | 'zh'): Promise<number> {
    return this.prisma.lesson.count({
      where: {
        status: 'PUBLISHED',
        level: { track: { language: { code: languageCode } } },
      },
    });
  }

  /** Completed published lessons for a user in a language. */
  async countCompletedLessons(
    userId: string,
    languageCode: 'ja' | 'zh',
  ): Promise<number> {
    return this.prisma.userLessonCompletion.count({
      where: {
        userId,
        lesson: {
          status: 'PUBLISHED',
          level: { track: { language: { code: languageCode } } },
        },
      },
    });
  }

  /** Characters in a learning status (LEARNING or REVIEW) for a language. */
  async countCharactersLearning(
    userId: string,
    languageCode: 'ja' | 'zh',
  ): Promise<number> {
    return this.prisma.userCharacterProgress.count({
      where: {
        userId,
        status: { in: ['LEARNING', 'REVIEW'] },
        character: { languageCode },
      },
    });
  }

  /** Mastered characters for a user in a language. */
  async countCharactersMastered(
    userId: string,
    languageCode: 'ja' | 'zh',
  ): Promise<number> {
    return this.prisma.userCharacterProgress.count({
      where: {
        userId,
        status: 'MASTERED',
        character: { languageCode },
      },
    });
  }

  /** Review schedules due now (or overdue) for a user. */
  async countReviewDue(userId: string): Promise<number> {
    return this.prisma.reviewSchedule.count({
      where: {
        userId,
        nextReviewAt: { lte: new Date() },
      },
    });
  }

  // ---------------------------------------------------------------------------
  // Track progress (PRD 20.7)
  // ---------------------------------------------------------------------------

  async findTrack(trackId: string) {
    return this.prisma.learningTrack.findUnique({
      where: { id: trackId },
      select: { id: true, code: true, name: true, status: true },
    });
  }

  async countTrackLessons(trackId: string): Promise<number> {
    return this.prisma.lesson.count({
      where: {
        status: 'PUBLISHED',
        level: { trackId },
      },
    });
  }

  async countTrackCompletedLessons(
    userId: string,
    trackId: string,
  ): Promise<number> {
    return this.prisma.userLessonCompletion.count({
      where: {
        userId,
        lesson: {
          status: 'PUBLISHED',
          level: { trackId },
        },
      },
    });
  }

  /**
   * Character IDs belonging to a track via curriculum mappings, falling back
   * to lesson characters when no mappings exist.
   */
  async getTrackCharacterIds(trackId: string): Promise<string[]> {
    const mappings = await this.prisma.curriculumCharacterMapping.findMany({
      where: { trackId },
      select: { characterId: true },
      distinct: ['characterId'],
    });
    if (mappings.length > 0) {
      return mappings.map((m) => m.characterId);
    }

    const lessonChars = await this.prisma.lessonCharacter.findMany({
      where: { lesson: { status: 'PUBLISHED', level: { trackId } } },
      select: { characterId: true },
      distinct: ['characterId'],
    });
    return lessonChars.map((lc) => lc.characterId);
  }

  async countTrackCharactersByStatus(
    userId: string,
    characterIds: string[],
    status: ProgressStatus | ProgressStatus[],
  ): Promise<number> {
    if (characterIds.length === 0) return 0;
    return this.prisma.userCharacterProgress.count({
      where: {
        userId,
        characterId: { in: characterIds },
        status: Array.isArray(status) ? { in: status } : status,
      },
    });
  }

  // ---------------------------------------------------------------------------
  // Character progress list (PRD 20.7)
  // ---------------------------------------------------------------------------

  async listCharacterProgress(params: {
    userId: string;
    status?: ProgressStatus;
    language?: string;
    limit: number;
    cursor?: { updatedAt: Date; id: string };
  }) {
    const where: Prisma.UserCharacterProgressWhereInput = {
      userId: params.userId,
      ...(params.status ? { status: params.status } : {}),
      ...(params.language
        ? { character: { languageCode: params.language } }
        : {}),
      ...(params.cursor
        ? {
            OR: [
              { updatedAt: { lt: params.cursor.updatedAt } },
              {
                updatedAt: params.cursor.updatedAt,
                id: { lt: params.cursor.id },
              },
            ],
          }
        : {}),
    };

    const rows = await this.prisma.userCharacterProgress.findMany({
      where,
      orderBy: [{ updatedAt: 'desc' }, { id: 'desc' }],
      take: params.limit + 1,
      select: {
        id: true,
        characterId: true,
        status: true,
        practiceCount: true,
        successfulCount: true,
        masteryScore: true,
        lastPracticedAt: true,
        updatedAt: true,
        character: {
          select: { glyph: true, languageCode: true },
        },
      },
    });

    const hasMore = rows.length > params.limit;
    const items = hasMore ? rows.slice(0, params.limit) : rows;
    const last = items[items.length - 1];
    const nextCursor =
      hasMore && last ? { updatedAt: last.updatedAt, id: last.id } : null;

    return { items, nextCursor };
  }

  // ---------------------------------------------------------------------------
  // Lesson completions (PRD 20.7)
  // ---------------------------------------------------------------------------

  /** All published lessons with the caller's completion state. */
  async listLessonsWithCompletion(userId: string) {
    return this.prisma.lesson.findMany({
      where: { status: 'PUBLISHED' },
      orderBy: [
        { level: { sortOrder: 'asc' } },
        { level: { track: { code: 'asc' } } },
        { sortOrder: 'asc' },
      ],
      select: {
        id: true,
        title: true,
        level: {
          select: {
            sortOrder: true,
            track: { select: { code: true, language: { select: { code: true } } } },
          },
        },
        userCompletions: {
          where: { userId },
          select: { completedAt: true },
          take: 1,
        },
      },
    });
  }

  /** Completion rows for a set of lesson IDs (sync response). */
  async getLessonCompletions(userId: string, lessonIds: string[]) {
    if (lessonIds.length === 0) return [];
    return this.prisma.userLessonCompletion.findMany({
      where: { userId, lessonId: { in: lessonIds } },
      select: { lessonId: true, completedAt: true },
    });
  }

  async getLessonsByIds(lessonIds: string[]) {
    if (lessonIds.length === 0) return [];
    return this.prisma.lesson.findMany({
      where: { id: { in: lessonIds }, status: 'PUBLISHED' },
      select: { id: true, title: true },
    });
  }

  // ---------------------------------------------------------------------------
  // Guest sync (PRD 23.3)
  // ---------------------------------------------------------------------------

  /** Character IDs that exist among the given set. */
  async findExistingCharacterIds(characterIds: string[]): Promise<Set<string>> {
    if (characterIds.length === 0) return new Set();
    const rows = await this.prisma.character.findMany({
      where: { id: { in: characterIds } },
      select: { id: true },
    });
    return new Set(rows.map((r) => r.id));
  }

  /** recordIds already synchronised for this user (PRD 23.3 dedup). */
  async findSyncedRecordIds(
    userId: string,
    recordIds: string[],
  ): Promise<Set<string>> {
    if (recordIds.length === 0) return new Set();
    const rows = await this.prisma.progressSyncRecord.findMany({
      where: { userId, recordId: { in: recordIds } },
      select: { recordId: true },
    });
    return new Set(rows.map((r) => r.recordId));
  }

  /** Load current progress rows for a set of characters. */
  async getProgressRows(userId: string, characterIds: string[]) {
    if (characterIds.length === 0) return [];
    return this.prisma.userCharacterProgress.findMany({
      where: { userId, characterId: { in: characterIds } },
      select: {
        characterId: true,
        status: true,
        practiceCount: true,
        successfulCount: true,
        masteryScore: true,
        lastPracticedAt: true,
        updatedAt: true,
      },
    });
  }

  /** Load published lessons referenced by the batch. */
  async getPublishedLessons(lessonIds: string[]) {
    if (lessonIds.length === 0) return [];
    return this.prisma.lesson.findMany({
      where: { id: { in: lessonIds }, status: 'PUBLISHED' },
      select: { id: true, title: true },
    });
  }

  /**
   * Apply the guest merge for one batch inside a single transaction (PRD 23.3):
   * - sum practice/successful counts for not-yet-synced records only
   * - bestScore -> masteryScore via max
   * - lastPracticedAt via latest
   * - lessonCompleted OR-merge into user_lesson_completions
   * - claim recordIds in progress_sync_records (unique guard against races)
   * - ensure a server-side review schedule exists
   *
   * Returns post-merge progress rows and lesson completions for the response.
   */
  async mergeGuestBatch(params: {
    userId: string;
    batchId: string;
    records: Array<{
      recordId: string;
      characterId: string;
      practiceCount: number;
      successfulCount: number;
      bestScore: number;
      lastPracticedAt: Date;
      lessonCompleted: boolean;
      lessonId?: string;
    }>;
    publishedLessonIds: Set<string>;
  }): Promise<{
    importedRecords: number;
    skippedRecords: number;
    characterIds: string[];
    lessonIds: string[];
  }> {
    const { userId, batchId, records, publishedLessonIds } = params;

    return this.prisma.$transaction(async (tx) => {
      // Claim stable record IDs first — unique(userId, recordId) is the dedup gate.
      const claimed = await tx.progressSyncRecord.createMany({
        data: records.map((r) => ({
          userId,
          recordId: r.recordId,
          batchId,
        })),
        skipDuplicates: true,
      });
      const importedCount = claimed.count;
      const skippedRecords = records.length - importedCount;

      // Only merge records we actually claimed in this call.
      const synced = await tx.progressSyncRecord.findMany({
        where: {
          userId,
          recordId: { in: records.map((r) => r.recordId) },
          batchId,
        },
        select: { recordId: true },
      });
      const claimedIds = new Set(synced.map((s) => s.recordId));
      const toMerge = records.filter((r) => claimedIds.has(r.recordId));

      const characterIds = [
        ...new Set(toMerge.map((r) => r.characterId)),
      ];
      const lessonIds = [
        ...new Set(
          toMerge
            .filter((r) => r.lessonCompleted && r.lessonId)
            .map((r) => r.lessonId as string)
            .filter((id) => publishedLessonIds.has(id)),
        ),
      ];

      // Merge character progress (sum counts, max bestScore, latest timestamp).
      for (const characterId of characterIds) {
        const rows = toMerge.filter((r) => r.characterId === characterId);
        const deltaPractice = rows.reduce((s, r) => s + r.practiceCount, 0);
        const deltaSuccess = rows.reduce((s, r) => s + r.successfulCount, 0);
        const bestScore = Math.max(...rows.map((r) => r.bestScore));
        const latest = new Date(
          Math.max(...rows.map((r) => r.lastPracticedAt.getTime())),
        );

        const existing = await tx.userCharacterProgress.findUnique({
          where: {
            userId_characterId: { userId, characterId },
          },
          select: {
            practiceCount: true,
            successfulCount: true,
            masteryScore: true,
            lastPracticedAt: true,
            status: true,
          },
        });

        const practiceCount = (existing?.practiceCount ?? 0) + deltaPractice;
        const successfulCount = (existing?.successfulCount ?? 0) + deltaSuccess;
        const masteryScore = Math.max(
          Number(existing?.masteryScore ?? 0),
          bestScore,
        );
        const prevLast = existing?.lastPracticedAt;
        const lastPracticedAt =
          prevLast && prevLast > latest ? prevLast : latest;

        // Guest data is not authoritative for mastery (PRD 23.1): promote NEW
        // to LEARNING once practiced, never downgrade MASTERED.
        let status: ProgressStatus = existing?.status ?? 'NEW';
        if (status === 'NEW' && practiceCount > 0) {
          status = 'LEARNING';
        }

        await tx.userCharacterProgress.upsert({
          where: { userId_characterId: { userId, characterId } },
          create: {
            userId,
            characterId,
            status,
            practiceCount,
            successfulCount,
            masteryScore,
            lastPracticedAt,
          },
          update: {
            status,
            practiceCount,
            successfulCount,
            masteryScore,
            lastPracticedAt,
          },
        });

        // Server-side review schedule (PRD 23.3): create with policy interval
        // if missing; never trust client-supplied intervals (none are sent).
        const schedule = await tx.reviewSchedule.findUnique({
          where: { userId_characterId: { userId, characterId } },
          select: { id: true },
        });
        if (!schedule) {
          const successRate =
            practiceCount > 0 ? successfulCount / practiceCount : 0;
          const intervalDays =
            successRate >= 0.8 ? 3 : successRate >= 0.5 ? 1 : 0;
          const nextReviewAt = new Date();
          if (intervalDays === 0) {
            nextReviewAt.setHours(nextReviewAt.getHours() + 4);
          } else {
            nextReviewAt.setDate(nextReviewAt.getDate() + intervalDays);
          }
          await tx.reviewSchedule.create({
            data: {
              userId,
              characterId,
              nextReviewAt,
              intervalDays,
            },
          });
        }
      }

      // Lesson completion OR-merge (once completed, stays completed).
      for (const lessonId of lessonIds) {
        await tx.userLessonCompletion.upsert({
          where: { userId_lessonId: { userId, lessonId } },
          create: { userId, lessonId },
          update: {},
        });
      }

      return {
        importedRecords: importedCount,
        skippedRecords,
        characterIds,
        lessonIds,
      };
    });
  }

  /** Progress rows for the sync response (post-merge). */
  async getProgressForCharacters(userId: string, characterIds: string[]) {
    if (characterIds.length === 0) return [];
    return this.prisma.userCharacterProgress.findMany({
      where: { userId, characterId: { in: characterIds } },
      select: {
        characterId: true,
        status: true,
        practiceCount: true,
        successfulCount: true,
        masteryScore: true,
        lastPracticedAt: true,
        updatedAt: true,
        character: {
          select: { glyph: true, languageCode: true },
        },
      },
    });
  }
}
