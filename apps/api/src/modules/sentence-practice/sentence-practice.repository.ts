import { Injectable } from '@nestjs/common';
import type { PracticeResult, Prisma, ScriptVariant } from '@prisma/client';
import { PrismaService } from '../../prisma/prisma.service';

/** Glyph resolution result for one analyzed token. */
export interface ResolvedGlyph {
  glyph: string;
  characterId: string | null;
  strokeCount: number | null;
  strokeDataStatus: 'AVAILABLE' | 'MISSING' | 'UNVERIFIED';
}

/** Rows needed to build a session detail response. */
export interface SessionBundle {
  session: NonNullable<Awaited<ReturnType<SentencePracticeRepository['findSessionById']>>>;
  characters: Awaited<ReturnType<SentencePracticeRepository['listCharacters']>>;
  attempts: Awaited<ReturnType<SentencePracticeRepository['listAttempts']>>;
}

/**
 * Repository for sentence-practice persistence.
 * Owns sentence_practice_sessions / _characters / __attempts.
 */
@Injectable()
export class SentencePracticeRepository {
  constructor(private prisma: PrismaService) {}

  /**
   * Resolve published characters by glyph + language + scriptVariant in one query.
   * Stroke availability: VERIFIED CharacterStrokeSet => AVAILABLE,
   * other sets only => UNVERIFIED, none => MISSING (public stroke endpoint
   * only serves VERIFIED assets).
   */
  async resolvePublishedGlyphs(
    glyphs: string[],
    languageCode: string,
    scriptVariant: ScriptVariant,
  ): Promise<Map<string, ResolvedGlyph>> {
    const unique = [...new Set(glyphs)];
    const result = new Map<string, ResolvedGlyph>();
    if (unique.length === 0) {
      return result;
    }

    const rows = await this.prisma.character.findMany({
      where: {
        glyph: { in: unique },
        languageCode,
        scriptVariant,
        status: 'PUBLISHED',
      },
      select: {
        id: true,
        glyph: true,
        scriptVariant: true,
        strokeCount: true,
        strokeSets: {
          select: { qualityStatus: true, strokeCount: true, createdAt: true },
        },
      },
    });

    // Prefer an exact scriptVariant match when several rows share a glyph
    // (the where clause should already narrow this, but be defensive).
    const byGlyph = new Map<string, (typeof rows)[number]>();
    for (const row of rows) {
      const existing = byGlyph.get(row.glyph);
      if (!existing || row.scriptVariant === scriptVariant) {
        byGlyph.set(row.glyph, row);
      }
    }
    for (const glyph of unique) {
      const row = byGlyph.get(glyph);
      if (!row) {
        result.set(glyph, {
          glyph,
          characterId: null,
          strokeCount: null,
          strokeDataStatus: 'MISSING',
        });
        continue;
      }

      const verified = row.strokeSets
        .filter((set) => set.qualityStatus === 'VERIFIED')
        .sort((a, b) => b.createdAt.getTime() - a.createdAt.getTime());
      const hasAny = row.strokeSets.length > 0;
      const strokeDataStatus: ResolvedGlyph['strokeDataStatus'] = verified.length
        ? 'AVAILABLE'
        : hasAny
          ? 'UNVERIFIED'
          : 'MISSING';

      result.set(glyph, {
        glyph,
        characterId: row.id,
        strokeCount: verified[0]?.strokeCount ?? row.strokeCount,
        strokeDataStatus,
      });
    }
    return result;
  }

  /** Create session + character rows atomically. Guest sessions get a hashed secret. */
  async createSessionWithCharacters(input: {
    userId: string | null;
    /** SHA-256 hex of the issued guest secret (never plaintext). */
    guestToken?: string | null;
    /** Guest expiry (30 days); null for authed sessions. */
    expiresAt?: Date | null;
    originalText: string;
    normalizedText: string;
    language: string;
    scriptVariant: string;
    status?: string;
    characters: Array<{
      character: string;
      position: number;
      tokenIndex: number;
      characterId: string | null;
      practiceStatus: string;
      strokeDataStatus: string;
    }>;
  }) {
    return this.prisma.$transaction(async (tx) => {
      const session = await tx.sentencePracticeSession.create({
        data: {
          userId: input.userId,
          guestToken: input.guestToken ?? null,
          expiresAt: input.expiresAt ?? null,
          originalText: input.originalText,
          normalizedText: input.normalizedText,
          language: input.language,
          scriptVariant: input.scriptVariant,
          status: input.status ?? 'READY',
        },
      });

      if (input.characters.length > 0) {
        await tx.sentencePracticeCharacter.createMany({
          data: input.characters.map((row) => ({
            sessionId: session.id,
            character: row.character,
            position: row.position,
            tokenIndex: row.tokenIndex,
            characterId: row.characterId,
            practiceStatus: row.practiceStatus,
            strokeDataStatus: row.strokeDataStatus,
          })),
        });
      }

      return session;
    });
  }

  /** Create an empty session (no character rows). */
  async createSession(input: {
    userId: string | null;
    originalText: string;
    normalizedText: string;
    language: string;
    scriptVariant: string;
    status?: string;
  }) {
    return this.prisma.sentencePracticeSession.create({
      data: { ...input, status: input.status ?? 'READY' },
    });
  }

  async findSessionById(sessionId: string) {
    return this.prisma.sentencePracticeSession.findUnique({
      where: { id: sessionId },
    });
  }

  async listCharacters(sessionId: string) {
    return this.prisma.sentencePracticeCharacter.findMany({
      where: { sessionId },
      orderBy: { position: 'asc' },
    });
  }

  async listAttempts(sessionId: string) {
    return this.prisma.sentencePracticeAttempt.findMany({
      where: { sessionId },
      orderBy: { createdAt: 'asc' },
    });
  }

  async findCharacterAtPosition(sessionId: string, position: number) {
    return this.prisma.sentencePracticeCharacter.findUnique({
      where: { sessionId_position: { sessionId, position } },
    });
  }

  /**
   * Mark one character COMPLETED and record an attempt in one transaction.
   * Optionally links writingAttemptId when the client already saved a ledger row.
   */
  async completeCharacter(input: {
    sessionId: string;
    sentenceCharacterId: string;
    characterId: string | null;
    writingAttemptId?: string;
  }) {
    return this.prisma.$transaction(async (tx) => {
      const updated = await tx.sentencePracticeCharacter.update({
        where: { id: input.sentenceCharacterId },
        data: { practiceStatus: 'COMPLETED' },
      });

      const attempt = await tx.sentencePracticeAttempt.create({
        data: {
          sessionId: input.sessionId,
          sentenceCharacterId: input.sentenceCharacterId,
          characterId: input.characterId,
          writingAttemptId: input.writingAttemptId ?? null,
          completedAt: new Date(),
        },
      });

      // Flip session lifecycle once the first character is completed.
      const session = await tx.sentencePracticeSession.findUnique({
        where: { id: input.sessionId },
        select: { status: true },
      });
      if (session && session.status === 'READY') {
        await tx.sentencePracticeSession.update({
          where: { id: input.sessionId },
          data: { status: 'IN_PROGRESS' },
        });
      }

      return { character: updated, attempt };
    });
  }

  /** Adopt a guest session for the signed-in user (sync). */
  async adoptSession(sessionId: string, userId: string) {
    return this.prisma.sentencePracticeSession.update({
      where: { id: sessionId },
      data: { userId },
    });
  }

  /**
   * Delete a session and its dependents (attempts → characters → session)
   * in one transaction. FK relations also declare onDelete: Cascade, but the
   * explicit order keeps the transaction correct regardless of DB settings.
   */
  async deleteSession(sessionId: string): Promise<void> {
    await this.prisma.$transaction([
      this.prisma.sentencePracticeAttempt.deleteMany({ where: { sessionId } }),
      this.prisma.sentencePracticeCharacter.deleteMany({ where: { sessionId } }),
      this.prisma.sentencePracticeSession.delete({ where: { id: sessionId } }),
    ]);
  }

  /** Remove guest sessions (userId null) whose expiresAt has passed. */
  async deleteExpiredGuestSessions(now: Date): Promise<number> {
    const result = await this.prisma.sentencePracticeSession.deleteMany({
      where: { userId: null, expiresAt: { lt: now } },
    });
    return result.count;
  }

  /** Optional bulk status updates from a complete payload. */
  async applyCharacterStatuses(
    sessionId: string,
    statuses: Array<{ position: number; practiceStatus: string }>,
  ): Promise<void> {
    if (statuses.length === 0) return;
    await this.prisma.$transaction(
      statuses.map((entry) =>
        this.prisma.sentencePracticeCharacter.updateMany({
          where: { sessionId, position: entry.position },
          data: { practiceStatus: entry.practiceStatus },
        }),
      ),
    );
  }

  /**
   * Progress counters for a session. completed and practiceable share the same
   * population: rows with a resolved character AND VERIFIED stroke data
   * (strokeDataStatus = 'AVAILABLE'). UNVERIFIED / MISSING rows are excluded
   * so they can never inflate the denominator or the completion gate.
   */
  async computeProgress(sessionId: string): Promise<{
    completed: number;
    total: number;
    practiceable: number;
    percent: number;
  }> {
    const total = await this.prisma.sentencePracticeCharacter.count({
      where: { sessionId },
    });

    const practiceable = await this.prisma.sentencePracticeCharacter.count({
      where: { sessionId, characterId: { not: null }, strokeDataStatus: 'AVAILABLE' },
    });

    const completed = await this.prisma.sentencePracticeCharacter.count({
      where: {
        sessionId,
        characterId: { not: null },
        strokeDataStatus: 'AVAILABLE',
        practiceStatus: 'COMPLETED',
      },
    });

    const percent = practiceable > 0 ? Math.round((completed / practiceable) * 100) : 0;
    return { completed, total, practiceable, percent };
  }

  /** True when every practiceable (AVAILABLE) character is COMPLETED. */
  async allPracticeableCompleted(sessionId: string): Promise<boolean> {
    const remaining = await this.prisma.sentencePracticeCharacter.count({
      where: {
        sessionId,
        characterId: { not: null },
        strokeDataStatus: 'AVAILABLE',
        practiceStatus: { not: 'COMPLETED' },
      },
    });
    return remaining === 0;
  }

  async markSessionStatus(sessionId: string, status: string): Promise<void> {
    await this.prisma.sentencePracticeSession.update({
      where: { id: sessionId },
      data: { status },
    });
  }

  /**
   * Validate writingAttemptId exists and belongs to the caller.
   * Guests cannot link attempts (WritingAttempt.userId is non-null), so a
   * guest session always fails this check.
   */
  async writingAttemptExists(id: string, userId: string | null): Promise<boolean> {
    if (!userId) {
      return false;
    }
    const row = await this.prisma.writingAttempt.findFirst({
      where: { id, userId },
      select: { id: true },
    });
    return row !== null;
  }

  /**
   * True when the caller-owned attempt was recorded for this exact character.
   * Guards completeCharacter against linking an attempt that was evaluated for
   * a different glyph (even within the same session).
   */
  async writingAttemptMatchesCharacter(
    id: string,
    userId: string | null,
    characterId: string,
  ): Promise<boolean> {
    if (!userId) {
      return false;
    }
    const row = await this.prisma.writingAttempt.findFirst({
      where: { id, userId, characterId },
      select: { id: true },
    });
    return row !== null;
  }

  /**
   * PracticeResult of a caller-owned attempt, or null when the attempt does
   * not exist / is not owned by the caller.
   */
  async writingAttemptResult(id: string, userId: string | null): Promise<PracticeResult | null> {
    if (!userId) {
      return null;
    }
    const row = await this.prisma.writingAttempt.findFirst({
      where: { id, userId },
      select: { result: true },
    });
    return row?.result ?? null;
  }

  /**
   * evaluationSource of a caller-owned attempt (F-01 completion gate):
   * 'SERVER' when re-verified under SERVER_EVAL_VERIFY, 'CLIENT_LOCAL'
   * for browser-side verdicts (ADR-002). Null when not found / not owned.
   */
  async writingAttemptEvaluationSource(
    id: string,
    userId: string | null,
  ): Promise<string | null> {
    if (!userId) {
      return null;
    }
    const row = await this.prisma.writingAttempt.findFirst({
      where: { id, userId },
      select: { evaluationSource: true },
    });
    return row?.evaluationSource ?? null;
  }
}

/** Re-export Prisma transaction type helpers for service use. */
export type SentenceTx = Prisma.TransactionClient;
