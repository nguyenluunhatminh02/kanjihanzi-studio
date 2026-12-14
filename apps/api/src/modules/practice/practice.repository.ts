import { Injectable, NotFoundException } from '@nestjs/common';
import { Prisma, PracticeMode, PracticeResult, ProgressStatus } from '@prisma/client';
import { PrismaService } from '../../prisma/prisma.service';

/** Opaque cursor payload for attempt history pagination. */
export interface AttemptCursor {
  createdAt: Date;
  id: string;
}

/**
 * Repository for practice persistence (PRD sections 19.2, 20.6).
 * Owns writing_attempts, writing_attempt_strokes and user_character_progress.
 */
@Injectable()
export class PracticeRepository {
  constructor(private prisma: PrismaService) {}

  /** Find an attempt by unique (userId, idempotencyKey). */
  async findByIdempotencyKey(userId: string, idempotencyKey: string) {
    return this.prisma.writingAttempt.findUnique({
      where: {
        userId_idempotencyKey: { userId, idempotencyKey },
      },
      include: { strokes: { orderBy: { strokeIndex: 'asc' } } },
    });
  }

  /** Find a single attempt scoped to a user. */
  async findAttemptById(userId: string, attemptId: string) {
    return this.prisma.writingAttempt.findFirst({
      where: { id: attemptId, userId },
      include: { strokes: { orderBy: { strokeIndex: 'asc' } } },
    });
  }

  /** Character must exist; lesson (when provided) must exist and be published. */
  async validateReferences(characterId: string, lessonId?: string): Promise<void> {
    const character = await this.prisma.character.findUnique({
      where: { id: characterId },
      select: { id: true },
    });
    if (!character) {
      throw new NotFoundException('Character not found');
    }

    if (lessonId) {
      const lesson = await this.prisma.lesson.findUnique({
        where: { id: lessonId },
        select: { id: true, status: true },
      });
      if (!lesson) {
        throw new NotFoundException('Lesson not found');
      }
      if (lesson.status !== 'PUBLISHED') {
        throw new NotFoundException('Lesson is not published');
      }
    }
  }

  /**
   * Dataset version must be known for the character (PRD section 20.6).
   * Accepts any versioned stroke set; historical versions remain valid.
   */
  async isDatasetVersionKnown(characterId: string, datasetVersion: string) {
    const count = await this.prisma.characterStrokeSet.count({
      where: { characterId, datasetVersion },
    });
    return count > 0;
  }

  /**
   * Load the stroke set for a character + dataset version so the server
   * can re-run evaluateAttempt (SERVER_EVAL_VERIFY). Returns null when the
   * version is not known for this character.
   */
  async findStrokeSetForEvaluation(characterId: string, datasetVersion: string) {
    return this.prisma.characterStrokeSet.findFirst({
      where: { characterId, datasetVersion },
      select: {
        characterId: true,
        strokeCount: true,
        datasetVersion: true,
        writingStandard: true,
        coordinateSystem: true,
        strokes: true,
        directionVerified: true,
        assetKey: true,
      },
    });
  }

  /** Prior progress status for a user+character pair, if any. */
  async findUserProgress(userId: string, characterId: string) {
    return this.prisma.userCharacterProgress.findUnique({
      where: {
        userId_characterId: { userId, characterId },
      },
      select: { status: true },
    });
  }

  /**
   * Persist attempt + strokes + progress update atomically (PRD sections 14.5, 24.2).
   * Returns the created attempt id.
   */
  async createAttemptWithProgress(input: {
    userId: string;
    characterId: string;
    lessonId?: string;
    attemptMode: PracticeMode;
    datasetVersion: string;
    algorithmVersion: string;
    totalStrokes: number;
    passedStrokes: number;
    mistakeCount: number;
    overallScore: number;
    result: PracticeResult;
    durationMs: number;
    idempotencyKey: string;
    strokeResults: Array<{
      strokeIndex: number;
      score: number;
      passed: boolean;
      errors: string[];
      metrics?: Record<string, number>;
    }>;
    progress: {
      status: ProgressStatus;
      masteryScore: number;
      lastPracticedAt: Date;
    };
  }): Promise<string> {
    const attempt = await this.prisma.$transaction(async (tx) => {
      const created = await tx.writingAttempt.create({
        data: {
          userId: input.userId,
          characterId: input.characterId,
          lessonId: input.lessonId,
          attemptMode: input.attemptMode,
          datasetVersion: input.datasetVersion,
          algorithmVersion: input.algorithmVersion,
          totalStrokes: input.totalStrokes,
          passedStrokes: input.passedStrokes,
          mistakeCount: input.mistakeCount,
          overallScore: input.overallScore,
          result: input.result,
          durationMs: input.durationMs,
          idempotencyKey: input.idempotencyKey,
          strokes: {
            create: input.strokeResults.map((stroke) => ({
              strokeIndex: stroke.strokeIndex,
              score: stroke.score,
              passed: stroke.passed,
              errorCodes: stroke.errors,
              metrics: (stroke.metrics ?? {}) as Prisma.InputJsonValue,
            })),
          },
        },
      });

      const existing = await tx.userCharacterProgress.findUnique({
        where: {
          userId_characterId: {
            userId: input.userId,
            characterId: input.characterId,
          },
        },
        select: { practiceCount: true, successfulCount: true },
      });

      const practiceCount = (existing?.practiceCount ?? 0) + 1;
      const successfulCount =
        (existing?.successfulCount ?? 0) + (input.result === 'PASSED' ? 1 : 0);

      await tx.userCharacterProgress.upsert({
        where: {
          userId_characterId: {
            userId: input.userId,
            characterId: input.characterId,
          },
        },
        update: {
          status: input.progress.status,
          practiceCount,
          successfulCount,
          masteryScore: input.progress.masteryScore,
          lastPracticedAt: input.progress.lastPracticedAt,
        },
        create: {
          userId: input.userId,
          characterId: input.characterId,
          status: input.progress.status,
          practiceCount,
          successfulCount,
          masteryScore: input.progress.masteryScore,
          lastPracticedAt: input.progress.lastPracticedAt,
        },
      });

      return created;
    });

    return attempt.id;
  }

  /** Recent attempts for a user, optionally filtered, cursor-paginated. */
  async listAttempts(params: {
    userId: string;
    characterId?: string;
    lessonId?: string;
    mode?: PracticeMode;
    limit: number;
    cursor?: AttemptCursor;
  }) {
    const where: Prisma.WritingAttemptWhereInput = {
      userId: params.userId,
      ...(params.characterId ? { characterId: params.characterId } : {}),
      ...(params.lessonId ? { lessonId: params.lessonId } : {}),
      ...(params.mode ? { attemptMode: params.mode } : {}),
      ...(params.cursor
        ? {
            OR: [
              { createdAt: { lt: params.cursor.createdAt } },
              {
                createdAt: params.cursor.createdAt,
                id: { lt: params.cursor.id },
              },
            ],
          }
        : {}),
    };

    const rows = await this.prisma.writingAttempt.findMany({
      where,
      orderBy: [{ createdAt: 'desc' }, { id: 'desc' }],
      take: params.limit + 1,
      select: {
        id: true,
        userId: true,
        idempotencyKey: true,
        characterId: true,
        lessonId: true,
        attemptMode: true,
        datasetVersion: true,
        algorithmVersion: true,
        totalStrokes: true,
        passedStrokes: true,
        mistakeCount: true,
        overallScore: true,
        durationMs: true,
        result: true,
        createdAt: true,
      },
    });

    const hasMore = rows.length > params.limit;
    const attempts = hasMore ? rows.slice(0, params.limit) : rows;
    const last = attempts[attempts.length - 1];
    const nextCursor = hasMore && last ? { createdAt: last.createdAt, id: last.id } : null;

    return { attempts, nextCursor };
  }

  /** All attempts for one character scoped to a user (newest first). */
  async listCharacterAttempts(userId: string, characterId: string) {
    return this.prisma.writingAttempt.findMany({
      where: { userId, characterId },
      orderBy: [{ createdAt: 'desc' }, { id: 'desc' }],
      take: 100,
      select: {
        id: true,
        userId: true,
        idempotencyKey: true,
        characterId: true,
        lessonId: true,
        attemptMode: true,
        datasetVersion: true,
        algorithmVersion: true,
        totalStrokes: true,
        passedStrokes: true,
        mistakeCount: true,
        overallScore: true,
        durationMs: true,
        result: true,
        createdAt: true,
      },
    });
  }

  /** Load recent completed attempts used by the mastery rule (PRD 24.2). */
  async loadMasteryWindow(userId: string, characterId: string, take: number) {
    return this.prisma.writingAttempt.findMany({
      where: {
        userId,
        characterId,
        result: { not: 'INCOMPLETE' },
      },
      orderBy: [{ createdAt: 'desc' }, { id: 'desc' }],
      take,
      select: {
        result: true,
        overallScore: true,
        strokes: {
          where: { passed: false },
          select: { errorCodes: true },
        },
      },
    });
  }
}
