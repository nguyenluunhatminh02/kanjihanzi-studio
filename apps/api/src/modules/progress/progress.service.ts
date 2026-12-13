import {
  BadRequestException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import type {
  CharacterProgress,
  LanguageProgressStats,
  LessonCompletion,
  ListCharacterProgressQuery,
  PageMeta,
  ProgressSummary,
  SyncProgressRequest,
  SyncProgressResponse,
  TrackProgress,
} from '@kanjihanzi/shared';
import {
  SYNC_BATCH_MAX_RECORDS,
  syncProgressRequestSchema,
} from '@kanjihanzi/shared';
import type { CharacterProgressStatus } from '@kanjihanzi/shared';
import { ProgressRepository } from './progress.repository';

/** Default page size for character progress (PRD section 20.10). */
const DEFAULT_LIMIT = 20;
const MAX_LIMIT = 100;

/**
 * Progress service (PRD sections 20.7, 23.1–23.3).
 * Dashboard aggregates, per-track/character/lesson lists and guest merge.
 */
@Injectable()
export class ProgressService {
  constructor(private repository: ProgressRepository) {}

  // ---------------------------------------------------------------------------
  // GET /progress/summary (PRD 20.7)
  // ---------------------------------------------------------------------------

  async getSummary(userId: string): Promise<{ data: ProgressSummary }> {
    const [japanese, chinese, reviewDue] = await Promise.all([
      this.buildLanguageStats(userId, 'ja'),
      this.buildLanguageStats(userId, 'zh'),
      this.repository.countReviewDue(userId),
    ]);

    return {
      data: { japanese, chinese, reviewDue },
    };
  }

  private async buildLanguageStats(
    userId: string,
    languageCode: 'ja' | 'zh',
  ): Promise<LanguageProgressStats> {
    const [completedLessons, totalLessons, charactersLearning, charactersMastered] =
      await Promise.all([
        this.repository.countCompletedLessons(userId, languageCode),
        this.repository.countPublishedLessons(languageCode),
        this.repository.countCharactersLearning(userId, languageCode),
        this.repository.countCharactersMastered(userId, languageCode),
      ]);

    return {
      completedLessons,
      totalLessons,
      charactersLearning,
      charactersMastered,
    };
  }

  // ---------------------------------------------------------------------------
  // GET /progress/tracks/:id (PRD 20.7)
  // ---------------------------------------------------------------------------

  async getTrackProgress(
    userId: string,
    trackId: string,
  ): Promise<{ data: TrackProgress }> {
    const track = await this.repository.findTrack(trackId);
    if (!track) {
      throw new NotFoundException({
        code: 'TRACK_NOT_FOUND',
        message: 'Learning track not found',
      });
    }

    const characterIds = await this.repository.getTrackCharacterIds(trackId);
    const [completedLessons, totalLessons, learning, mastered] =
      await Promise.all([
        this.repository.countTrackCompletedLessons(userId, trackId),
        this.repository.countTrackLessons(trackId),
        this.repository.countTrackCharactersByStatus(
          userId,
          characterIds,
          ['LEARNING', 'REVIEW'],
        ),
        this.repository.countTrackCharactersByStatus(
          userId,
          characterIds,
          'MASTERED',
        ),
      ]);

    return {
      data: {
        trackId: track.id,
        completedLessons,
        totalLessons,
        charactersLearning: learning,
        charactersMastered: mastered,
      },
    };
  }

  // ---------------------------------------------------------------------------
  // GET /progress/characters (PRD 20.7)
  // ---------------------------------------------------------------------------

  async listCharacters(
    userId: string,
    query: ListCharacterProgressQuery,
  ): Promise<{ data: CharacterProgress[]; page: PageMeta }> {
    const limit = Math.min(
      Math.max(query.limit ?? DEFAULT_LIMIT, 1),
      MAX_LIMIT,
    );
    const cursor = query.cursor ? this.decodeCursor(query.cursor) : undefined;

    const { items, nextCursor } = await this.repository.listCharacterProgress({
      userId,
      status: query.status as never,
      language: query.language,
      limit,
      cursor,
    });

    const data: CharacterProgress[] = items.map((row) => ({
      characterId: row.characterId,
      glyph: row.character.glyph,
      language: row.character.languageCode as 'ja' | 'zh',
      status: row.status as CharacterProgressStatus,
      practiceCount: row.practiceCount,
      successfulCount: row.successfulCount,
      masteryScore: Number(row.masteryScore),
      ...(row.lastPracticedAt
        ? { lastPracticedAt: row.lastPracticedAt.toISOString() }
        : {}),
      updatedAt: row.updatedAt.toISOString(),
    }));

    return {
      data,
      page: {
        limit,
        nextCursor: nextCursor ? this.encodeCursor(nextCursor) : null,
      },
    };
  }

  // ---------------------------------------------------------------------------
  // GET /progress/lessons (PRD 20.7)
  // ---------------------------------------------------------------------------

  async listLessons(userId: string): Promise<{ data: LessonCompletion[] }> {
    const rows = await this.repository.listLessonsWithCompletion(userId);

    const data: LessonCompletion[] = rows.map((row) => {
      const completion = row.userCompletions[0];
      return {
        lessonId: row.id,
        title: row.title,
        completed: Boolean(completion),
        ...(completion
          ? { completedAt: completion.completedAt.toISOString() }
          : {}),
      };
    });

    return { data };
  }

  // ---------------------------------------------------------------------------
  // POST /progress/sync (PRD 23.2–23.3)
  // ---------------------------------------------------------------------------

  async sync(
    userId: string,
    body: unknown,
  ): Promise<{ data: SyncProgressResponse }> {
    // Empty batch has a dedicated error code (integration-test contract).
    const preliminary = body as { records?: unknown } | null | undefined;
    if (
      !preliminary ||
      !Array.isArray(preliminary.records) ||
      preliminary.records.length === 0
    ) {
      throw new BadRequestException({
        code: 'SYNC_BATCH_EMPTY',
        message: 'Batch must contain at least one record',
      });
    }

    if (preliminary.records.length > SYNC_BATCH_MAX_RECORDS) {
      throw new BadRequestException({
        code: 'SYNC_PAYLOAD_TOO_LARGE',
        message: `Batch exceeds the maximum of ${SYNC_BATCH_MAX_RECORDS} records`,
      });
    }

    // Payload validation via shared Zod (PRD 23.2 step 5).
    const parsed = syncProgressRequestSchema.safeParse(body);
    if (!parsed.success) {
      throw new BadRequestException({
        code: 'VALIDATION_ERROR',
        message: 'Sync payload failed validation',
        details: parsed.error.issues.map((issue) => ({
          field: issue.path.join('.'),
          message: issue.message,
        })),
      });
    }

    const request: SyncProgressRequest = parsed.data;

    // All referenced characters must exist (integration-test contract: 400).
    const characterIds = [
      ...new Set(request.records.map((r) => r.characterId)),
    ];
    const knownCharacters = await this.repository.findExistingCharacterIds(
      characterIds,
    );
    const unknown = characterIds.filter((id) => !knownCharacters.has(id));
    if (unknown.length > 0) {
      throw new BadRequestException({
        code: 'CHARACTER_NOT_FOUND',
        message: `Unknown character id in sync batch: ${unknown.join(', ')}`,
      });
    }

    // Dedup gate: skip recordIds already synchronised for this user.
    const recordIds = request.records.map((r) => r.recordId);
    const alreadySynced = await this.repository.findSyncedRecordIds(
      userId,
      recordIds,
    );

    const freshRecords = request.records.filter(
      (r) => !alreadySynced.has(r.recordId),
    );
    let skippedRecords = request.records.length - freshRecords.length;

    // Lessons referenced with lessonCompleted must be published to count.
    const requestedLessonIds = [
      ...new Set(
        request.records
          .filter((r) => r.lessonCompleted && r.lessonId)
          .map((r) => r.lessonId as string),
      ),
    ];
    const publishedLessons = await this.repository.getPublishedLessons(
      requestedLessonIds,
    );
    const publishedLessonIds = new Set(publishedLessons.map((l) => l.id));

    let importedRecords = 0;
    let mergedCharacterIds: string[] = [];
    let mergedLessonIds: string[] = [];

    if (freshRecords.length > 0) {
      const result = await this.repository.mergeGuestBatch({
        userId,
        batchId: request.batchId,
        records: freshRecords.map((r) => ({
          recordId: r.recordId,
          characterId: r.characterId,
          practiceCount: r.practiceCount,
          successfulCount: r.successfulCount,
          bestScore: r.bestScore,
          lastPracticedAt: new Date(r.lastPracticedAt),
          lessonCompleted: r.lessonCompleted,
          ...(r.lessonId ? { lessonId: r.lessonId } : {}),
        })),
        publishedLessonIds,
      });
      importedRecords = result.importedRecords;
      // Records claimed by a concurrent request count as skipped.
      skippedRecords += freshRecords.length - result.importedRecords;
      mergedCharacterIds = result.characterIds;
      mergedLessonIds = result.lessonIds;
    }

    // Canonical post-merge state (PRD 23.2 step 7).
    const progressRows = await this.repository.getProgressForCharacters(
      userId,
      mergedCharacterIds,
    );
    const characters: CharacterProgress[] = progressRows.map((row) => ({
      characterId: row.characterId,
      glyph: row.character.glyph,
      language: row.character.languageCode as 'ja' | 'zh',
      status: row.status as CharacterProgressStatus,
      practiceCount: row.practiceCount,
      successfulCount: row.successfulCount,
      masteryScore: Number(row.masteryScore),
      ...(row.lastPracticedAt
        ? { lastPracticedAt: row.lastPracticedAt.toISOString() }
        : {}),
      updatedAt: row.updatedAt.toISOString(),
    }));

    const completions = await this.repository.getLessonCompletions(
      userId,
      mergedLessonIds,
    );
    const completionByLesson = new Map(
      completions.map((c) => [c.lessonId, c]),
    );
    const lessons: LessonCompletion[] = mergedLessonIds.map((lessonId) => {
      const completion = completionByLesson.get(lessonId);
      const title = publishedLessons.find((l) => l.id === lessonId)?.title;
      return {
        lessonId,
        ...(title ? { title } : {}),
        completed: Boolean(completion),
        ...(completion
          ? { completedAt: completion.completedAt.toISOString() }
          : {}),
      };
    });

    return {
      data: {
        batchId: request.batchId,
        importedRecords,
        skippedRecords,
        characters,
        lessons,
      },
    };
  }

  // ---------------------------------------------------------------------------
  // Cursor helpers (opaque base64url, same shape as practice/review)
  // ---------------------------------------------------------------------------

  private encodeCursor(cursor: { updatedAt: Date; id: string }): string {
    return Buffer.from(
      JSON.stringify({
        updatedAt: cursor.updatedAt.toISOString(),
        id: cursor.id,
      }),
    ).toString('base64url');
  }

  private decodeCursor(encoded: string): { updatedAt: Date; id: string } {
    try {
      const decoded = Buffer.from(encoded, 'base64url').toString('utf-8');
      const parsed = JSON.parse(decoded) as {
        updatedAt: string;
        id: string;
      };
      return { updatedAt: new Date(parsed.updatedAt), id: parsed.id };
    } catch {
      throw new BadRequestException({
        code: 'VALIDATION_ERROR',
        message: 'Invalid cursor',
      });
    }
  }
}
