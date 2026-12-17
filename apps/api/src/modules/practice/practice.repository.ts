import { Injectable, NotFoundException } from '@nestjs/common';
import { Prisma, PracticeMode, PracticeResult, ProgressStatus, ScriptVariant } from '@prisma/client';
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

  /**
   * Character must exist and be published; lesson (when provided) must exist
   * and be published. Returns the character's scriptVariant so callers can
   * resolve stroke-geometry identity without a second lookup.
   */
  async validateReferences(
    characterId: string,
    lessonId?: string,
  ): Promise<{ id: string; scriptVariant: ScriptVariant }> {
    const character = await this.prisma.character.findUnique({
      where: { id: characterId },
      select: { id: true, status: true, scriptVariant: true },
    });
    if (!character) {
      throw new NotFoundException('Character not found');
    }
    // F-17: unpublished characters are not practiceable — hide behind 404.
    if (character.status !== 'PUBLISHED') {
      throw new NotFoundException('Character is not published');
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

    return { id: character.id, scriptVariant: character.scriptVariant };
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
   * Load the canonical VERIFIED stroke set for a character + dataset version
   * so the server can enforce totalStrokes (F-02) and re-run evaluateAttempt
   * (F-01 / SERVER_EVAL_VERIFY). Deterministic ordering — never a bare
   * findFirst. Returns null when no VERIFIED set exists for the version.
   */
  async findStrokeSetForEvaluation(characterId: string, datasetVersion: string) {
    return this.prisma.characterStrokeSet.findFirst({
      where: { characterId, datasetVersion, qualityStatus: 'VERIFIED' },
      orderBy: [{ datasetVersion: 'desc' }, { createdAt: 'desc' }],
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
   * Persist attempt + counters + mastery update atomically (PRD sections 14.5, 24.2).
   *
   * F-15: progress counters use atomic `{ increment: 1 }` (no read-modify-write
   * of raw numbers) and the mastery status/score recompute runs inside the same
   * transaction AFTER the increment, reading the incremented row back.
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
    /** F-01: SERVER when re-verified, CLIENT_LOCAL when browser-side only. */
    evaluationSource: string;
    strokeResults: Array<{
      strokeIndex: number;
      score: number;
      passed: boolean;
      errors: string[];
      metrics?: Record<string, number>;
    }>;
    lastPracticedAt: Date;
    /**
     * Recompute mastery inside the transaction after the atomic increment.
     * Receives the incremented counters plus the prior status (null on create).
     */
    recomputeProgress: (ctx: {
      practiceCount: number;
      successfulCount: number;
      priorStatus: ProgressStatus | null;
    }) => { status: ProgressStatus; masteryScore: number };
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
          evaluationSource: input.evaluationSource,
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
        select: { status: true },
      });

      // F-15: atomic increments — never read raw counters and write them back.
      await tx.userCharacterProgress.upsert({
        where: {
          userId_characterId: {
            userId: input.userId,
            characterId: input.characterId,
          },
        },
        update: {
          practiceCount: { increment: 1 },
          successfulCount: { increment: input.result === 'PASSED' ? 1 : 0 },
          lastPracticedAt: input.lastPracticedAt,
        },
        create: {
          userId: input.userId,
          characterId: input.characterId,
          status: 'LEARNING',
          practiceCount: 1,
          successfulCount: input.result === 'PASSED' ? 1 : 0,
          masteryScore: 0,
          lastPracticedAt: input.lastPracticedAt,
        },
      });

      // Read the incremented row, then recompute mastery in the same transaction.
      const incremented = await tx.userCharacterProgress.findUnique({
        where: {
          userId_characterId: {
            userId: input.userId,
            characterId: input.characterId,
          },
        },
        select: { practiceCount: true, successfulCount: true },
      });

      const outcome = input.recomputeProgress({
        practiceCount: incremented?.practiceCount ?? 1,
        successfulCount: incremented?.successfulCount ?? 0,
        priorStatus: existing?.status ?? null,
      });

      await tx.userCharacterProgress.update({
        where: {
          userId_characterId: {
            userId: input.userId,
            characterId: input.characterId,
          },
        },
        data: {
          status: outcome.status,
          masteryScore: outcome.masteryScore,
        },
      });

      // FR-041: seed the review schedule so due counts / completeReview can
      // find this character. Same initial-interval policy as the guest-sync
      // merge path (progress.repository.ts): interval from success rate.
      const schedule = await tx.reviewSchedule.findUnique({
        where: {
          userId_characterId: {
            userId: input.userId,
            characterId: input.characterId,
          },
        },
        select: { id: true },
      });
      if (!schedule) {
        const practiceCount = incremented?.practiceCount ?? 1;
        const successfulCount = incremented?.successfulCount ?? 0;
        const successRate = practiceCount > 0 ? successfulCount / practiceCount : 0;
        const intervalDays = successRate >= 0.8 ? 3 : successRate >= 0.5 ? 1 : 0;
        const nextReviewAt = new Date(input.lastPracticedAt);
        if (intervalDays === 0) {
          // Same day: schedule for 4 hours from now (guest-sync parity).
          nextReviewAt.setHours(nextReviewAt.getHours() + 4);
        } else {
          nextReviewAt.setDate(nextReviewAt.getDate() + intervalDays);
        }
        await tx.reviewSchedule.create({
          data: {
            userId: input.userId,
            characterId: input.characterId,
            nextReviewAt,
            intervalDays,
          },
        });
      }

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
        evaluationSource: true,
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
        evaluationSource: true,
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
