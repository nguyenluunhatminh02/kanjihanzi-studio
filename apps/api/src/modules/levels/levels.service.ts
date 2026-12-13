import {
  BadRequestException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import type {
  LessonDetail,
  LessonSummary,
  PageMeta,
} from '@kanjihanzi/shared';
import { PrismaService } from '../../prisma/prisma.service';

const DEFAULT_LIMIT = 20;
const MAX_LIMIT = 100;

/** Cursor payload for lesson pagination (sort_order keyset). */
interface LessonCursor {
  sortOrder: number;
  id: string;
}

/**
 * Levels / lessons service (PRD sections 18.3, 20.3).
 * Published lessons of a level, ordered by sort_order with cursor
 * pagination, plus lesson detail with ordered characters.
 */
@Injectable()
export class LevelsService {
  constructor(private readonly prisma: PrismaService) {}

  /**
   * Published lessons of a level ordered by sort_order (PRD 20.3).
   * Cursor pagination: keyset on (sort_order, id) ascending.
   */
  async findLessons(
    levelId: string,
    query: { limit?: number; cursor?: string },
  ): Promise<{ data: LessonSummary[]; page: PageMeta }> {
    const level = await this.prisma.learningLevel.findUnique({
      where: { id: levelId },
      select: { id: true },
    });
    if (!level) {
      throw new NotFoundException({
        code: 'NOT_FOUND',
        message: 'Level not found',
      });
    }

    const limit = Math.min(
      Math.max(query.limit ?? DEFAULT_LIMIT, 1),
      MAX_LIMIT,
    );
    const cursor = query.cursor
      ? this.decodeCursor(query.cursor)
      : undefined;

    const rows = await this.prisma.lesson.findMany({
      where: {
        levelId,
        status: 'PUBLISHED',
        ...(cursor
          ? {
              OR: [
                { sortOrder: { gt: cursor.sortOrder } },
                { sortOrder: cursor.sortOrder, id: { gt: cursor.id } },
              ],
            }
          : {}),
      },
      orderBy: [{ sortOrder: 'asc' }, { id: 'asc' }],
      take: limit + 1,
      select: {
        id: true,
        levelId: true,
        title: true,
        sortOrder: true,
        estimatedMinutes: true,
        status: true,
      },
    });

    const hasMore = rows.length > limit;
    const lessons = hasMore ? rows.slice(0, limit) : rows;
    const last = lessons[lessons.length - 1];
    const nextCursor =
      hasMore && last
        ? this.encodeCursor({ sortOrder: last.sortOrder, id: last.id })
        : null;

    return {
      data: lessons.map((lesson) => ({
        id: lesson.id,
        levelId: lesson.levelId,
        title: lesson.title,
        sortOrder: lesson.sortOrder,
        estimatedMinutes: lesson.estimatedMinutes,
        status: lesson.status,
      })),
      page: { limit, nextCursor },
    };
  }

  /**
   * Lesson detail with characters ordered by lesson sort_order (PRD 20.3).
   * Only published lessons are exposed on the public API.
   */
  async findLessonDetail(lessonId: string): Promise<LessonDetail> {
    const lesson = await this.prisma.lesson.findFirst({
      where: { id: lessonId, status: 'PUBLISHED' },
      include: {
        lessonCharacters: {
          orderBy: { sortOrder: 'asc' },
          select: {
            characterId: true,
            sortOrder: true,
            character: { select: { glyph: true } },
          },
        },
      },
    });

    if (!lesson) {
      throw new NotFoundException({
        code: 'LESSON_NOT_FOUND',
        message: 'Lesson not found',
      });
    }

    return {
      id: lesson.id,
      levelId: lesson.levelId,
      title: lesson.title,
      description: lesson.description ?? undefined,
      sortOrder: lesson.sortOrder,
      estimatedMinutes: lesson.estimatedMinutes,
      status: lesson.status,
      characters: lesson.lessonCharacters.map((link) => ({
        characterId: link.characterId,
        glyph: link.character.glyph,
        sortOrder: link.sortOrder,
      })),
    };
  }

  /** Encode an opaque lesson cursor (base64url JSON). */
  private encodeCursor(cursor: LessonCursor): string {
    return Buffer.from(
      JSON.stringify({ sortOrder: cursor.sortOrder, id: cursor.id }),
    ).toString('base64url');
  }

  /** Decode an opaque lesson cursor; rejects malformed values. */
  private decodeCursor(encoded: string): LessonCursor {
    try {
      const parsed: unknown = JSON.parse(
        Buffer.from(encoded, 'base64url').toString('utf-8'),
      );
      if (
        typeof parsed !== 'object' ||
        parsed === null ||
        typeof (parsed as LessonCursor).sortOrder !== 'number' ||
        typeof (parsed as LessonCursor).id !== 'string'
      ) {
        throw new Error('invalid cursor payload');
      }
      return {
        sortOrder: (parsed as LessonCursor).sortOrder,
        id: (parsed as LessonCursor).id,
      };
    } catch {
      throw new BadRequestException({
        code: 'VALIDATION_ERROR',
        message: 'Invalid cursor',
      });
    }
  }
}
