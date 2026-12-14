import {
  BadRequestException,
  ForbiddenException,
  Injectable,
  Logger,
  NotFoundException,
} from '@nestjs/common';
import { randomBytes } from 'node:crypto';
import type {
  AnalyzeSentenceRequest,
  AnalyzeSentenceResponse,
  CompleteSentencePracticeRequest,
  CompleteSentencePracticeResponse,
  SentenceAnalysisCharacter,
  SentenceCharacterPracticeStatus,
  SentencePracticeAttemptDto,
  SentencePracticeCharacterDto,
  SentencePracticeProgress,
  SentencePracticeSessionDto,
  SentencePracticeSessionResponse,
  SentencePracticeSessionStatus,
  SentenceStrokeDataStatus,
} from '@kanjihanzi/shared';
import {
  analyzeSentenceRequestSchema,
  completeSentencePracticeRequestSchema,
  parseSentence,
} from '@kanjihanzi/shared';
import { SentencePracticeRepository } from './sentence-practice.repository';
import type { AnalyzeSentenceDto } from './dto/analyze-sentence.dto';

/** Token types that are never persisted as practice rows. */
const SKIPPED_TOKEN_TYPES = new Set(['WHITESPACE', 'PUNCTUATION']);

/**
 * Sentence-to-Handwriting service.
 * Parses sentences, resolves published characters + VERIFIED stroke data,
 * and drives session lifecycle (analyze / read / complete / sync).
 */
@Injectable()
export class SentencePracticeService {
  private readonly logger = new Logger(SentencePracticeService.name);

  constructor(private readonly repository: SentencePracticeRepository) {}

  // ---------------------------------------------------------------------------
  // POST /sentence-practice/analyze  (and optional POST /sessions create)
  // ---------------------------------------------------------------------------

  async analyze(
    dto: AnalyzeSentenceDto | AnalyzeSentenceRequest,
    userId: string | null,
  ): Promise<{ data: AnalyzeSentenceResponse }> {
    const parsed = analyzeSentenceRequestSchema.safeParse(dto);
    if (!parsed.success) {
      throw new BadRequestException({
        code: 'VALIDATION_ERROR',
        message: 'Analyze payload failed validation',
        details: parsed.error.issues.map((issue) => ({
          field: issue.path.join('.'),
          message: issue.message,
        })),
      });
    }

    const request = parsed.data;
    const { tokens, normalized } = parseSentence(request.text, request.language);
    const languageCode = request.language;

    // Resolve only non-whitespace / non-punctuation tokens (task contract).
    const practiceTokens = tokens.filter((token) => !SKIPPED_TOKEN_TYPES.has(token.type));
    const glyphs = practiceTokens.map((token) => token.character);
    const resolved = await this.repository.resolvePublishedGlyphs(
      glyphs,
      languageCode,
      request.scriptVariant,
    );

    const characterRows = practiceTokens.map((token) => {
      const match = resolved.get(token.character);
      const characterId = match?.characterId ?? null;
      const strokeDataStatus: SentenceStrokeDataStatus = match?.strokeDataStatus ?? 'MISSING';
      // Practiceable requires BOTH a resolved character row AND VERIFIED stroke
      // data (AVAILABLE). UNVERIFIED / MISSING stroke data is UNSUPPORTED even
      // when the character record exists — matches computeProgress below.
      const practiceStatus: SentenceCharacterPracticeStatus =
        characterId && strokeDataStatus === 'AVAILABLE' ? 'NOT_STARTED' : 'UNSUPPORTED';

      return {
        character: token.character,
        position: token.position,
        tokenIndex: token.position,
        characterId,
        practiceStatus,
        strokeDataStatus,
        strokeCount: match?.strokeCount ?? null,
        tokenType: token.type,
      };
    });

    // Guest sessions get a secret token required for subsequent access.
    const guestToken = userId ? null : randomBytes(32).toString('hex');

    const session = await this.repository.createSessionWithCharacters({
      userId,
      guestToken,
      originalText: request.text,
      normalizedText: normalized,
      language: request.language,
      scriptVariant: request.scriptVariant,
      status: 'READY',
      characters: characterRows,
    });

    const analysisCharacters: SentenceAnalysisCharacter[] = characterRows.map((row) => ({
      position: row.position,
      character: row.character,
      type: row.tokenType as SentenceAnalysisCharacter['type'],
      ...(row.characterId ? { characterId: row.characterId } : {}),
      ...(row.strokeCount !== null ? { strokeCount: row.strokeCount } : {}),
      strokeDataAvailable: row.strokeDataStatus === 'AVAILABLE',
      status: row.practiceStatus,
    }));

    const practiceableCharacters = characterRows.filter(
      (row) => row.practiceStatus !== 'UNSUPPORTED',
    ).length;
    const unsupportedCharacters = characterRows.length - practiceableCharacters;

    this.logger.debug(
      `Analyzed session ${session.id}: ${characterRows.length} rows ` +
        `(${practiceableCharacters} practiceable) for language=${request.language}`,
    );

    return {
      data: {
        sessionId: session.id,
        ...(guestToken ? { guestToken } : {}),
        originalText: session.originalText,
        totalCharacters: characterRows.length,
        practiceableCharacters,
        unsupportedCharacters,
        characters: analysisCharacters,
      },
    };
  }

  /** Optional create: same pipeline as analyze, returns full session payload. */
  async createSession(
    dto: AnalyzeSentenceDto | AnalyzeSentenceRequest,
    userId: string | null,
  ): Promise<{ data: SentencePracticeSessionResponse }> {
    const analyzed = await this.analyze(dto, userId);
    // Guest sessions issue a secret; pass it so getSession can authorize the read.
    return this.getSession(analyzed.data.sessionId, userId, analyzed.data.guestToken ?? null);
  }

  // ---------------------------------------------------------------------------
  // GET session / characters / progress
  // ---------------------------------------------------------------------------

  async getSession(
    sessionId: string,
    userId: string | null,
    guestToken?: string | null,
  ): Promise<{ data: SentencePracticeSessionResponse }> {
    const bundle = await this.loadSessionBundle(sessionId, userId, guestToken);
    return {
      data: {
        session: this.toSessionDto(bundle.session),
        characters: bundle.characters.map((row) => this.toCharacterDto(row, bundle.characters)),
        attempts: bundle.attempts.map((row) => this.toAttemptDto(row)),
        progress: await this.repository.computeProgress(sessionId),
      },
    };
  }

  async listCharacters(
    sessionId: string,
    userId: string | null,
    guestToken?: string | null,
  ): Promise<{ data: SentencePracticeCharacterDto[] }> {
    const session = await this.loadSessionBundle(sessionId, userId, guestToken);
    return {
      data: session.characters.map((row) => this.toCharacterDto(row, session.characters)),
    };
  }

  async getProgress(
    sessionId: string,
    userId: string | null,
    guestToken?: string | null,
  ): Promise<{ data: SentencePracticeProgress }> {
    await this.loadSessionBundle(sessionId, userId, guestToken);
    return { data: await this.repository.computeProgress(sessionId) };
  }

  // ---------------------------------------------------------------------------
  // POST complete one character
  // ---------------------------------------------------------------------------

  async completeCharacter(
    sessionId: string,
    characterPosition: number,
    body: { writingAttemptId?: string } & CompleteSentencePracticeRequest,
    userId: string | null,
    guestToken?: string | null,
  ): Promise<{ data: CompleteSentencePracticeResponse }> {
    if (!Number.isInteger(characterPosition) || characterPosition < 0) {
      throw new BadRequestException({
        code: 'VALIDATION_ERROR',
        message: 'characterPosition must be a non-negative integer',
      });
    }

    await this.loadSessionBundle(sessionId, userId, guestToken);

    const row = await this.repository.findCharacterAtPosition(sessionId, characterPosition);
    if (!row) {
      throw new NotFoundException({
        code: 'NOT_FOUND',
        message: `No character at position ${characterPosition} in session`,
      });
    }

    // Unsupported / unresolvable rows cannot be completed.
    if (!row.characterId || row.practiceStatus === 'UNSUPPORTED') {
      throw new BadRequestException({
        code: 'NOT_PRACTICEABLE',
        message: 'Character has no stroke data and cannot be completed',
      });
    }

    // A passing evaluation is mandatory: completion must be backed by a real
    // result (P0 security gate). Authenticated sessions link a server-side
    // WritingAttempt row; guests cannot own ledger rows (evaluation runs in
    // the browser per ADR-002), so they must send an explicit PASSED claim.
    // An empty body is rejected for everyone.
    //
    // Guest clientResult PASSED is explicitly local-practice progression,
    // not verified mastery: there is no server-side ledger row or geometry
    // re-check behind this claim (ADR-002 browser-side evaluation).
    const writingAttemptId = body.writingAttemptId;
    const clientResult = (body as { clientResult?: string }).clientResult;

    if (userId) {
      // Authenticated path: full server-side verification of the ledger row.
      if (!writingAttemptId) {
        throw new BadRequestException({
          code: 'MISSING_ATTEMPT',
          message: 'writingAttemptId is required to complete a character',
        });
      }

      const owned = await this.repository.writingAttemptExists(writingAttemptId, userId);
      if (!owned) {
        throw new BadRequestException({
          code: 'ATTEMPT_NOT_FOUND',
          message: 'writingAttemptId does not reference an existing attempt owned by you',
        });
      }

      const matchesCharacter = await this.repository.writingAttemptMatchesCharacter(
        writingAttemptId,
        userId,
        row.characterId,
      );
      if (!matchesCharacter) {
        throw new BadRequestException({
          code: 'ATTEMPT_CHARACTER_MISMATCH',
          message: 'writingAttemptId was evaluated for a different character',
        });
      }

      const attemptResult = await this.repository.writingAttemptResult(writingAttemptId, userId);
      if (attemptResult !== 'PASSED') {
        throw new BadRequestException({
          code: 'ATTEMPT_NOT_PASSED',
          message: `writingAttemptId must reference a PASSED attempt (got ${attemptResult ?? 'unknown'})`,
        });
      }
    } else {
      // Guest path: require an explicit PASSED claim; empty body rejected.
      if (clientResult !== 'PASSED') {
        throw new BadRequestException({
          code: 'MISSING_ATTEMPT',
          message:
            'Guest completion requires clientResult: "PASSED" (evaluation is client-side for guest sessions)',
        });
      }
      // Guests have no server-side ledger row to link.
    }

    // Optional bulk statuses from the shared complete contract.
    if (body.characterStatuses?.length) {
      const parsedStatuses = completeSentencePracticeRequestSchema.safeParse({
        characterStatuses: body.characterStatuses,
      });
      if (!parsedStatuses.success) {
        throw new BadRequestException({
          code: 'VALIDATION_ERROR',
          message: 'characterStatuses failed validation',
          details: parsedStatuses.error.issues.map((issue) => ({
            field: issue.path.join('.'),
            message: issue.message,
          })),
        });
      }
      await this.repository.applyCharacterStatuses(
        sessionId,
        parsedStatuses.data.characterStatuses ?? [],
      );
    }

    await this.repository.completeCharacter({
      sessionId,
      sentenceCharacterId: row.id,
      characterId: row.characterId,
      writingAttemptId,
    });

    const progress = await this.repository.computeProgress(sessionId);
    if (progress.practiceable > 0 && progress.completed >= progress.practiceable) {
      await this.repository.markSessionStatus(sessionId, 'COMPLETED');
    }

    const refreshed = await this.repository.findSessionById(sessionId);
    if (!refreshed) {
      throw new NotFoundException({ code: 'NOT_FOUND', message: 'Session not found' });
    }

    this.logger.debug(`Completed character position=${characterPosition} in session ${sessionId}`);

    return {
      data: {
        session: this.toSessionDto(refreshed),
        progress: await this.repository.computeProgress(sessionId),
      },
    };
  }

  // ---------------------------------------------------------------------------
  // POST sync — adopt guest session for the signed-in user
  // ---------------------------------------------------------------------------

  async syncSession(
    sessionId: string,
    userId: string,
    guestToken?: string | null,
  ): Promise<{ data: SentencePracticeSessionDto }> {
    const session = await this.repository.findSessionById(sessionId);
    if (!session) {
      throw new NotFoundException({ code: 'NOT_FOUND', message: 'Session not found' });
    }

    if (session.userId && session.userId !== userId) {
      throw new ForbiddenException({
        code: 'FORBIDDEN',
        message: 'Session belongs to another user',
      });
    }

    // Already owned by this user — idempotent success.
    if (session.userId === userId) {
      return { data: this.toSessionDto(session) };
    }

    // Guest session: require the guest secret before adoption.
    if (!session.guestToken || !guestToken || session.guestToken !== guestToken) {
      throw new ForbiddenException({
        code: 'FORBIDDEN',
        message: 'Invalid or missing guest token for this session',
      });
    }

    const adopted = await this.repository.adoptSession(sessionId, userId);
    this.logger.log(`Adopted guest session ${sessionId} for user ${userId}`);
    return { data: this.toSessionDto(adopted) };
  }

  // ---------------------------------------------------------------------------
  // Internals
  // ---------------------------------------------------------------------------

  /**
   * Load session + enforce access:
   * - Bound to a user: only that user may access.
   * - Guest (userId null): X-Sentence-Guest-Token must match the secret issued at analyze.
   */
  private async loadSessionBundle(
    sessionId: string,
    userId: string | null,
    guestToken?: string | null,
  ) {
    const session = await this.repository.findSessionById(sessionId);
    if (!session) {
      throw new NotFoundException({ code: 'NOT_FOUND', message: 'Session not found' });
    }

    if (session.userId) {
      if (session.userId !== userId) {
        throw new ForbiddenException({
          code: 'FORBIDDEN',
          message: 'Session belongs to another user',
        });
      }
    } else {
      // Guest session: require matching secret.
      if (!session.guestToken || !guestToken || session.guestToken !== guestToken) {
        throw new ForbiddenException({
          code: 'FORBIDDEN',
          message: 'Invalid or missing guest token for this session',
        });
      }
    }

    const [characters, attempts] = await Promise.all([
      this.repository.listCharacters(sessionId),
      this.repository.listAttempts(sessionId),
    ]);

    return { session, characters, attempts };
  }

  private toSessionDto(row: {
    id: string;
    userId: string | null;
    originalText: string;
    normalizedText: string;
    language: string;
    scriptVariant: string;
    status: string;
    createdAt: Date;
    updatedAt: Date;
  }): SentencePracticeSessionDto {
    return {
      id: row.id,
      userId: row.userId,
      originalText: row.originalText,
      normalizedText: row.normalizedText,
      language: row.language as SentencePracticeSessionDto['language'],
      scriptVariant: row.scriptVariant as SentencePracticeSessionDto['scriptVariant'],
      status: row.status as SentencePracticeSessionStatus,
      createdAt: row.createdAt.toISOString(),
      updatedAt: row.updatedAt.toISOString(),
    };
  }

  /**
   * Map a character row to the shared DTO.
   * `strokeCount` comes from the VERIFIED stroke set (or character fallback)
   * resolved at analyze time; we re-derive it only when the row has a
   * characterId and the stroke set was AVAILABLE at analysis.
   */
  private toCharacterDto(
    row: {
      id: string;
      sessionId: string;
      position: number;
      character: string;
      characterId: string | null;
      tokenIndex: number | null;
      practiceStatus: string;
      strokeDataStatus: string;
    },
    _all: Array<{ characterId: string | null }>,
  ): SentencePracticeCharacterDto {
    return {
      id: row.id,
      sessionId: row.sessionId,
      position: row.position,
      character: row.character,
      characterId: row.characterId,
      tokenIndex: row.tokenIndex,
      practiceStatus: row.practiceStatus as SentenceCharacterPracticeStatus,
      strokeDataStatus: row.strokeDataStatus as SentenceStrokeDataStatus,
      // strokeCount is not denormalized onto the row; clients fetch it via
      // GET /characters/:id/stroke-data when strokeDataStatus === 'AVAILABLE'.
    };
  }

  private toAttemptDto(row: {
    id: string;
    sessionId: string;
    sentenceCharacterId: string;
    characterId: string | null;
    writingAttemptId: string | null;
    completedAt: Date | null;
    createdAt: Date;
  }): SentencePracticeAttemptDto {
    return {
      id: row.id,
      sessionId: row.sessionId,
      sentenceCharacterId: row.sentenceCharacterId,
      characterId: row.characterId,
      writingAttemptId: row.writingAttemptId,
      completedAt: row.completedAt?.toISOString() ?? null,
      createdAt: row.createdAt.toISOString(),
    };
  }
}
