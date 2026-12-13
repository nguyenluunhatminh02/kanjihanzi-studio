import {
  Injectable,
  Logger,
  NotFoundException,
  BadRequestException,
} from '@nestjs/common';
import type {
  CreateAttemptResponse,
  AttemptDetail,
  CharacterAttemptHistory,
  PracticeAttemptRecord,
  PageMeta,
} from '@kanjihanzi/shared';
import { PracticeRepository } from './practice.repository';
import { PracticeValidator } from './practice.validator';
import { PracticeMapper } from './practice.mapper';
import { PracticeMasteryService } from './practice.mastery.service';
import type { CreateAttemptDto } from './dto/create-attempt.dto';

/** Default page size for attempt history (PRD section 20.10). */
const DEFAULT_LIMIT = 20;
const MAX_LIMIT = 100;

/**
 * Practice service (PRD sections 18.3, 20.6, 24.2).
 * Orchestrates validation, idempotency, persistence and mastery updates.
 */
@Injectable()
export class PracticeService {
  private readonly logger = new Logger(PracticeService.name);

  constructor(
    private repository: PracticeRepository,
    private validator: PracticeValidator,
    private mapper: PracticeMapper,
    private mastery: PracticeMasteryService,
  ) {}

  /**
   * Create attempt (PRD section 20.6).
   * - Validates payload shape and consistency
   * - Enforces idempotency via (userId, idempotencyKey)
   * - Verifies character, lesson, dataset version
   * - Persists attempt + strokes + progress update atomically
   * - Computes mastery status per PRD 24.2
   */
  async createAttempt(
    userId: string,
    dto: CreateAttemptDto,
  ): Promise<CreateAttemptResponse> {
    // 1. Validate stroke-level consistency (PRD 20.6 server validation)
    this.validator.validate(dto);

    // 2. Idempotency: if key already used by this user, return existing
    const existing = await this.repository.findByIdempotencyKey(
      userId,
      dto.idempotencyKey,
    );
    if (existing) {
      this.logger.debug(
        `Idempotency replay for user ${userId} key ${dto.idempotencyKey}`,
      );
      return this.mapper.toCreateResponse(
        existing.id,
        existing.result,
        existing.overallScore,
        false,
      );
    }

    // 3. Validate references (character exists, lesson published if provided)
    await this.repository.validateReferences(dto.characterId, dto.lessonId);

    // 4. Dataset version must be known (PRD 20.6)
    const versionKnown = await this.repository.isDatasetVersionKnown(
      dto.characterId,
      dto.datasetVersion,
    );
    if (!versionKnown) {
      throw new BadRequestException({
        code: 'UNKNOWN_DATASET_VERSION',
        message: `Dataset version ${dto.datasetVersion} is not known for this character`,
      });
    }

    // 5. Compute mastery status from recent window (PRD 24.2)
    const priorProgress = await this.repository.findUserProgress(
      userId,
      dto.characterId,
    );
    const masterySnapshots = await this.loadMasterySnapshots(
      userId,
      dto.characterId,
    );

    // Include the current attempt in the snapshot window
    const currentSnapshot = {
      result: dto.result as 'PASSED' | 'NEEDS_IMPROVEMENT',
      overallScore: dto.overallScore,
      failedErrorCodes: dto.strokeResults
        .filter((stroke) => !stroke.passed)
        .flatMap((stroke) => stroke.errors),
    };
    const snapshotsWithCurrent = [currentSnapshot, ...masterySnapshots];

    let outcome = this.mastery.compute(snapshotsWithCurrent);
    if (priorProgress) {
      outcome = this.mastery.preserveMastered(
        outcome,
        priorProgress.status,
        currentSnapshot,
      );
    }

    // 6. Persist attempt + strokes + progress in one transaction
    const attemptId = await this.repository.createAttemptWithProgress({
      userId,
      characterId: dto.characterId,
      lessonId: dto.lessonId,
      attemptMode: dto.mode,
      datasetVersion: dto.datasetVersion,
      algorithmVersion: dto.algorithmVersion,
      totalStrokes: dto.totalStrokes,
      passedStrokes: dto.passedStrokes,
      mistakeCount: dto.mistakeCount,
      overallScore: dto.overallScore,
      result: dto.result,
      durationMs: dto.durationMs,
      idempotencyKey: dto.idempotencyKey,
      strokeResults: dto.strokeResults,
      progress: {
        status: outcome.status,
        masteryScore: outcome.masteryScore,
        lastPracticedAt: new Date(),
      },
    });

    this.logger.log(
      `Saved attempt ${attemptId} for user ${userId} character ${dto.characterId} status=${outcome.status}`,
    );

    return this.mapper.toCreateResponse(attemptId, dto.result, dto.overallScore, true);
  }

  /** List attempts for a user with cursor pagination (PRD section 20.6). */
  async listAttempts(
    userId: string,
    query: {
      characterId?: string;
      lessonId?: string;
      mode?: string;
      limit?: number;
      cursor?: string;
    },
  ): Promise<{ data: PracticeAttemptRecord[]; page: PageMeta }> {
    const limit = Math.min(Math.max(query.limit ?? DEFAULT_LIMIT, 1), MAX_LIMIT);
    const cursor = query.cursor ? this.decodeCursor(query.cursor) : undefined;

    const { attempts, nextCursor } = await this.repository.listAttempts({
      userId,
      characterId: query.characterId,
      lessonId: query.lessonId,
      mode: query.mode as 'TRACE' | 'FREEHAND' | 'REVIEW' | undefined,
      limit,
      cursor,
    });

    return {
      data: attempts.map((attempt) => this.mapper.toAttemptRecord(attempt)),
      page: {
        limit,
        nextCursor: nextCursor ? this.encodeCursor(nextCursor) : null,
      },
    };
  }

  /** Get attempt detail scoped to user (PRD section 20.6). */
  async getAttemptDetail(userId: string, attemptId: string): Promise<AttemptDetail> {
    const attempt = await this.repository.findAttemptById(userId, attemptId);
    if (!attempt) {
      throw new NotFoundException({
        code: 'ATTEMPT_NOT_FOUND',
        message: 'Attempt not found',
      });
    }
    return this.mapper.toAttemptDetail(attempt);
  }

  /** Character attempt history for a user (PRD section 20.6). */
  async getCharacterHistory(
    userId: string,
    characterId: string,
  ): Promise<CharacterAttemptHistory> {
    await this.repository.validateReferences(characterId);

    const attempts = await this.repository.listCharacterAttempts(userId, characterId);
    return this.mapper.toCharacterHistory(characterId, attempts);
  }

  /** Load recent mastery-window snapshots (newest first). */
  private async loadMasterySnapshots(userId: string, characterId: string) {
    const rows = await this.repository.loadMasteryWindow(userId, characterId, 10);
    return rows.map((row) => ({
      result: row.result as 'PASSED' | 'NEEDS_IMPROVEMENT',
      overallScore: Number(row.overallScore),
      failedErrorCodes: (row.strokes ?? []).flatMap(
        (stroke) => (stroke.errorCodes as string[]) ?? [],
      ),
    }));
  }

  private encodeCursor(cursor: { createdAt: Date; id: string }): string {
    return Buffer.from(
      JSON.stringify({ createdAt: cursor.createdAt.toISOString(), id: cursor.id }),
    ).toString('base64url');
  }

  private decodeCursor(encoded: string): { createdAt: Date; id: string } {
    try {
      const decoded = Buffer.from(encoded, 'base64url').toString('utf-8');
      const parsed = JSON.parse(decoded);
      return { createdAt: new Date(parsed.createdAt), id: parsed.id };
    } catch {
      throw new BadRequestException({
        code: 'VALIDATION_ERROR',
        message: 'Invalid cursor',
      });
    }
  }
}
