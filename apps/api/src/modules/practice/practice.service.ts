import { BadRequestException, ConflictException, Injectable, Logger, NotFoundException } from '@nestjs/common';
import { existsSync, readFileSync, statSync } from 'node:fs';
import { isAbsolute, normalize, resolve, sep } from 'node:path';
import type {
  CreateAttemptResponse,
  AttemptDetail,
  CharacterAttemptHistory,
  PracticeAttemptRecord,
  PageMeta,
  UserStroke,
  CharacterStrokeData,
} from '@kanjihanzi/shared';
import { evaluateAttempt } from '@kanjihanzi/shared';
import { PracticeRepository } from './practice.repository';
import { PracticeValidator } from './practice.validator';
import { PracticeMapper } from './practice.mapper';
import { PracticeMasteryService } from './practice.mastery.service';
import type { CreateAttemptDto } from './dto/create-attempt.dto';

/** Default page size for attempt history (PRD section 20.10). */
const DEFAULT_LIMIT = 20;
const MAX_LIMIT = 100;

/** True when SERVER_EVAL_VERIFY is explicitly enabled (fail-closed gate). */
function serverEvalEnabled(): boolean {
  return process.env.SERVER_EVAL_VERIFY === 'true';
}

type MasterySnapshot = {
  result: 'PASSED' | 'NEEDS_IMPROVEMENT';
  overallScore: number;
  failedErrorCodes: string[];
};

/**
 * Practice service (PRD sections 18.3, 20.6, 24.2).
 * Orchestrates validation, idempotency, persistence and mastery updates.
 *
 * Evaluation integrity (PR-1 F-01): when SERVER_EVAL_VERIFY=true the server
 * re-runs evaluateAttempt BEFORE any DB write and fails closed — missing
 * strokes/geometry/evaluator errors reject the request instead of silently
 * trusting the client. Attempts record evaluationSource (SERVER vs
 * CLIENT_LOCAL).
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
   * - Enforces idempotency via (userId, idempotencyKey), including P2002 races
   * - Verifies character (PUBLISHED), lesson, dataset version
   * - F-02: totalStrokes must match the canonical VERIFIED stroke set
   * - F-01: when SERVER_EVAL_VERIFY=true, re-evaluates BEFORE any DB write
   * - Persists attempt + counters + mastery update atomically
   * - Computes mastery status per PRD 24.2
   */
  async createAttempt(userId: string, dto: CreateAttemptDto): Promise<CreateAttemptResponse> {
    // 1. Validate stroke-level consistency (PRD 20.6 server validation)
    this.validator.validate(dto);

    // 1b. F-21: userStrokes bounds (range + size caps) whenever present
    this.validator.validateUserStrokes(dto.userStrokes);

    // 2. Idempotency: same key + same payload replays; different payload → 409
    const existing = await this.repository.findByIdempotencyKey(userId, dto.idempotencyKey);
    if (existing) {
      this.assertIdempotencyPayloadMatch(dto, existing);
      this.logger.debug(`Idempotency replay for user ${userId} key ${dto.idempotencyKey}`);
      return this.mapper.toCreateResponse(
        existing.id,
        existing.result,
        existing.overallScore,
        false,
      );
    }

    // 3. Validate references (character PUBLISHED, lesson published if provided)
    const character = await this.repository.validateReferences(dto.characterId, dto.lessonId);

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

    // 5. F-02 (always-on): load canonical VERIFIED stroke set and require
    //    dto.totalStrokes to match its strokeCount.
    const strokeSet = await this.repository.findStrokeSetForEvaluation(
      dto.characterId,
      dto.datasetVersion,
    );
    if (strokeSet && dto.totalStrokes !== strokeSet.strokeCount) {
      throw new BadRequestException({
        code: 'TOTAL_STROKES_MISMATCH',
        message:
          `totalStrokes (${dto.totalStrokes}) does not match canonical stroke count ` +
          `(${strokeSet.strokeCount}) for character ${dto.characterId}`,
      });
    }

    // 6. F-01: server-side evaluation BEFORE any DB write (fail closed).
    let evaluationSource: 'SERVER' | 'CLIENT_LOCAL' = 'CLIENT_LOCAL';
    if (serverEvalEnabled()) {
      this.verifyEvaluationOrFailClosed(dto, strokeSet, character.scriptVariant);
      evaluationSource = 'SERVER';
    }

    // 7. Load mastery window (read-only) then persist attempt + atomic
    //    counters + in-transaction mastery recompute (F-15).
    const priorProgress = await this.repository.findUserProgress(userId, dto.characterId);
    const masterySnapshots = await this.loadMasterySnapshots(userId, dto.characterId);

    const currentSnapshot: MasterySnapshot = {
      result: dto.result as 'PASSED' | 'NEEDS_IMPROVEMENT',
      overallScore: dto.overallScore,
      failedErrorCodes: dto.strokeResults
        .filter((stroke) => !stroke.passed)
        .flatMap((stroke) => stroke.errors),
    };
    const snapshotsWithCurrent: MasterySnapshot[] = [currentSnapshot, ...masterySnapshots];

    let attemptId: string;
    try {
      attemptId = await this.repository.createAttemptWithProgress({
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
        evaluationSource,
        strokeResults: dto.strokeResults,
        lastPracticedAt: new Date(),
        recomputeProgress: ({ priorStatus }) => {
          // Runs inside the transaction AFTER the atomic counter increment.
          // priorStatus comes from the row read inside the same transaction;
          // snapshots were loaded read-only just before the write.
          let outcome = this.mastery.compute(snapshotsWithCurrent);
          const statusForPreserve = priorStatus ?? priorProgress?.status;
          if (statusForPreserve) {
            outcome = this.mastery.preserveMastered(outcome, statusForPreserve, currentSnapshot);
          }
          return outcome;
        },
      });
    } catch (err) {
      // F-16: unique-key race on (userId, idempotencyKey) → replay or 409.
      if (this.isUniqueViolation(err)) {
        const raced = await this.repository.findByIdempotencyKey(userId, dto.idempotencyKey);
        if (raced && this.payloadMatchesAttempt(dto, raced)) {
          this.logger.debug(
            `Idempotency P2002 replay for user ${userId} key ${dto.idempotencyKey}`,
          );
          return this.mapper.toCreateResponse(
            raced.id,
            raced.result,
            raced.overallScore,
            false,
          );
        }
        throw new ConflictException({
          code: 'IDEMPOTENCY_CONFLICT',
          message: 'Idempotency key already used with a different payload',
        });
      }
      throw err;
    }

    this.logger.log(
      `Saved attempt ${attemptId} for user ${userId} character ${dto.characterId} ` +
        `source=${evaluationSource}`,
    );

    return this.mapper.toCreateResponse(attemptId, dto.result, dto.overallScore, true);
  }

  /**
   * F-01 fail-closed verification. Runs BEFORE any DB write so a forged
   * PASSED never leaves an orphan attempt or mastery bump.
   *
   * Rejects with:
   * - EVALUATION_REQUIRED    when userStrokes is missing/empty
   * - EVALUATION_UNAVAILABLE when no VERIFIED stroke set / reference geometry
   * - EVALUATION_FAILED       when the evaluator itself throws
   * - EVALUATION_MISMATCH     when client claims PASSED but server disagrees
   */
  private verifyEvaluationOrFailClosed(
    dto: CreateAttemptDto,
    strokeSet: Awaited<ReturnType<PracticeRepository['findStrokeSetForEvaluation']>>,
    scriptVariant: CharacterStrokeData['scriptVariant'],
  ): void {
    if (!dto.userStrokes?.length) {
      throw new BadRequestException({
        code: 'EVALUATION_REQUIRED',
        message: 'userStrokes is required when SERVER_EVAL_VERIFY is enabled',
      });
    }

    if (!strokeSet) {
      throw new BadRequestException({
        code: 'EVALUATION_UNAVAILABLE',
        message:
          `No VERIFIED stroke set for character ${dto.characterId}@${dto.datasetVersion}; ` +
          'server evaluation cannot run',
      });
    }

    const reference = this.loadReferenceGeometry(strokeSet, scriptVariant);
    if (!reference) {
      throw new BadRequestException({
        code: 'EVALUATION_UNAVAILABLE',
        message:
          `No reference geometry for character ${dto.characterId}@${dto.datasetVersion}; ` +
          'server evaluation cannot run',
      });
    }

    const strokeData: CharacterStrokeData = {
      characterId: strokeSet.characterId,
      scriptVariant: reference.scriptVariant,
      writingStandard: strokeSet.writingStandard,
      datasetVersion: strokeSet.datasetVersion,
      coordinateSystem: reference.coordinateSystem,
      strokeCount: reference.strokeCount,
      strokes: reference.strokes,
    };

    const userStrokes: UserStroke[] = dto.userStrokes.map((s, i) => ({
      id: s.id ?? `stroke-${i}`,
      points: s.points.map((p) => ({
        x: p.x,
        y: p.y,
        timestamp: p.timestamp,
        pressure: p.pressure,
      })),
      startedAt: s.startedAt ?? 0,
      endedAt: s.endedAt ?? 0,
    }));

    let serverResult;
    try {
      serverResult = evaluateAttempt(userStrokes, strokeData);
    } catch (err) {
      this.logger.error(
        `Server evaluation failed for character ${dto.characterId}: ` +
          `${err instanceof Error ? err.message : String(err)}`,
      );
      throw new BadRequestException({
        code: 'EVALUATION_FAILED',
        message: 'Server-side evaluation could not run',
      });
    }

    const clientPassed = dto.result === 'PASSED';
    const serverPassed = serverResult.result === 'PASSED';
    const scoreDiff = Math.abs(dto.overallScore - serverResult.overallScore);

    if (clientPassed && !serverPassed) {
      this.logger.warn(
        `EVALUATION_MISMATCH character=${dto.characterId}: client=PASSED server=${serverResult.result} ` +
          `(score client=${dto.overallScore} server=${serverResult.overallScore})`,
      );
      throw new BadRequestException({
        code: 'EVALUATION_MISMATCH',
        message: 'Client-reported result does not match server evaluation',
      });
    }

    if (scoreDiff > 5 || clientPassed !== serverPassed) {
      this.logger.warn(
        `EVALUATION_DRIFT character=${dto.characterId}: client=${dto.result}(score=${dto.overallScore}) ` +
          `server=${serverResult.result}(score=${serverResult.overallScore})`,
      );
    }
  }

  /**
   * Resolve reference stroke geometry for SERVER_EVAL_VERIFY.
   *
   * Seed/import rows keep geometry in the immutable asset JSON referenced by
   * `assetKey` (the `strokes` column is only populated by the admin import
   * endpoint), so fall back to the asset file when the column is empty.
   * Returns null when neither source has usable geometry.
   */
  private loadReferenceGeometry(
    strokeSet: {
      characterId: string;
      strokeCount: number;
      writingStandard: string;
      datasetVersion: string;
      coordinateSystem: unknown;
      strokes: unknown;
      assetKey?: string | null;
      directionVerified: boolean;
    },
    scriptVariant: CharacterStrokeData['scriptVariant'],
  ): {
    scriptVariant: CharacterStrokeData['scriptVariant'];
    coordinateSystem: CharacterStrokeData['coordinateSystem'];
    strokeCount: number;
    strokes: CharacterStrokeData['strokes'];
  } | null {
    const fromColumn = Array.isArray(strokeSet.strokes) ? strokeSet.strokes : [];
    if (fromColumn.length > 0) {
      return {
        scriptVariant,
        coordinateSystem: strokeSet.coordinateSystem as CharacterStrokeData['coordinateSystem'],
        strokeCount: strokeSet.strokeCount,
        strokes: fromColumn as CharacterStrokeData['strokes'],
      };
    }

    const asset = this.readStrokeAsset(strokeSet.assetKey);
    if (!asset || !Array.isArray(asset.strokes) || asset.strokes.length === 0) {
      return null;
    }
    return {
      scriptVariant: (asset.scriptVariant ?? scriptVariant) as CharacterStrokeData['scriptVariant'],
      coordinateSystem: (asset.coordinateSystem ??
        strokeSet.coordinateSystem ??
        { width: 109, height: 109 }) as CharacterStrokeData['coordinateSystem'],
      strokeCount:
        typeof asset.strokeCount === 'number' && asset.strokeCount > 0
          ? asset.strokeCount
          : strokeSet.strokeCount,
      strokes: asset.strokes as CharacterStrokeData['strokes'],
    };
  }

  /** Read + parse the stroke asset JSON behind an assetKey, path-traversal safe. */
  private readStrokeAsset(assetKey: string | null | undefined): Record<string, unknown> | null {
    const key = (assetKey || '').replace(/^\/+/, '').replace(/^strokes\//, '');
    if (!key || isAbsolute(key)) return null;
    const safeKey = normalize(key).replace(/^(\.\.(\/|\\|$))+/, '');
    if (safeKey.startsWith('..')) return null;

    const roots = [
      process.env.STROKE_ASSETS_DIR,
      resolve(process.cwd(), 'apps/api/public/strokes'),
      resolve(process.cwd(), 'public/strokes'),
    ].filter((r): r is string => Boolean(r));

    for (const root of roots) {
      const absolute = resolve(root, safeKey);
      const assetsRoot = resolve(root);
      if (absolute !== assetsRoot && !absolute.startsWith(assetsRoot + sep)) continue;
      if (!existsSync(absolute) || !statSync(absolute).isFile()) continue;
      try {
        const parsed = JSON.parse(readFileSync(absolute, 'utf8')) as Record<string, unknown>;
        return parsed;
      } catch (err) {
        this.logger.warn(
          `Failed to read stroke asset ${safeKey}: ${err instanceof Error ? err.message : String(err)}`,
        );
        return null;
      }
    }
    return null;
  }

  /** True when err is a Prisma unique-constraint violation (P2002). */
  private isUniqueViolation(err: unknown): boolean {
    return (
      typeof err === 'object' &&
      err !== null &&
      'code' in err &&
      (err as { code?: unknown }).code === 'P2002'
    );
  }

  /** Payload identity fields used for idempotency replay comparison (F-16). */
  private payloadMatchesAttempt(
    dto: CreateAttemptDto,
    existing: {
      characterId: string;
      lessonId?: string | null;
      mode?: string;
      attemptMode?: string;
      datasetVersion: string;
      algorithmVersion: string;
      totalStrokes: number;
      passedStrokes: number;
      mistakeCount: number;
      /** Prisma Decimal | number | string — coerced via Number(). */
      overallScore: unknown;
      result: string;
      durationMs: number;
      strokes?: Array<{ strokeIndex: number }>;
    },
  ): boolean {
    const existingMode = existing.mode ?? existing.attemptMode;
    return (
      existing.characterId === dto.characterId &&
      (existing.lessonId ?? null) === (dto.lessonId ?? null) &&
      existingMode === dto.mode &&
      existing.datasetVersion === dto.datasetVersion &&
      existing.algorithmVersion === dto.algorithmVersion &&
      existing.totalStrokes === dto.totalStrokes &&
      existing.passedStrokes === dto.passedStrokes &&
      existing.mistakeCount === dto.mistakeCount &&
      Number(existing.overallScore) === dto.overallScore &&
      existing.result === dto.result &&
      existing.durationMs === dto.durationMs &&
      (existing.strokes?.length ?? dto.strokeResults.length) === dto.strokeResults.length
    );
  }

  /** F-16: replay only when the stored attempt matches; otherwise 409. */
  private assertIdempotencyPayloadMatch(
    dto: CreateAttemptDto,
    existing: Parameters<PracticeService['payloadMatchesAttempt']>[1],
  ): void {
    if (!this.payloadMatchesAttempt(dto, existing)) {
      throw new ConflictException({
        code: 'IDEMPOTENCY_CONFLICT',
        message: 'Idempotency key already used with a different payload',
      });
    }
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
  async getCharacterHistory(userId: string, characterId: string): Promise<CharacterAttemptHistory> {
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
