import {
  BadRequestException,
  Injectable,
  Logger,
  NotFoundException,
  ConflictException,
} from '@nestjs/common';
import { Prisma } from '@prisma/client';
import type {
  AdminCharacterResponse,
  AdminAuditAction,
  AdminCharacterSummary,
  AdminCharacterDetail,
  AdminLessonSummary,
  AdminLessonDetail,
  AdminStrokeDataSetSummary,
  AdminUserSummary,
} from './admin.types';
import { AdminAuditService } from './admin-audit.service';
import { PrismaService } from '../../prisma/prisma.service';
import type { CreateCharacterDto } from './dto/create-character.dto';
import type { UpdateCharacterDto } from './dto/update-character.dto';
import type { CreateLessonDto } from './dto/create-lesson.dto';
import type { UpdateLessonDto } from './dto/update-lesson.dto';
import type { ListAdminCharactersQueryDto } from './dto/list-admin-characters.query';
import type { ListAdminLessonsQueryDto } from './dto/list-admin-lessons.query';
import type { ListAdminStrokeDataQueryDto } from './dto/list-admin-stroke-data.query';
import type { ListAdminUsersQueryDto } from './dto/list-admin-users.query';
import type { UpdateAdminUserDto } from './dto/update-admin-user.dto';
import type { PaginatedApiSuccess, CharacterSentence } from '@kanjihanzi/shared';

const DEFAULT_LIMIT = 20;
const MAX_LIMIT = 100;

/** Escape LIKE/ILIKE wildcards so the search term matches literally. */
function escapeLike(term: string): string {
  return term.replace(/[\\%_]/g, (ch) => `\\${ch}`);
}

/** Coerce/validate `limit` before it reaches Prisma `take` (400 on invalid). */
function resolveLimit(raw: unknown): number {
  const value = raw === undefined || raw === null || raw === '' ? DEFAULT_LIMIT : Number(raw);
  if (!Number.isInteger(value) || value < 1 || value > MAX_LIMIT) {
    throw new BadRequestException({
      code: 'INVALID_LIMIT',
      message: 'limit must be an integer between 1 and 100',
    });
  }
  return value;
}

/**
 * Parse the characters.sentences JSONB column into the shared sentence shape.
 * Malformed rows are skipped so a bad payload never breaks the edit form.
 */
function normalizeSentencesForAdmin(raw: unknown): CharacterSentence[] {
  if (!Array.isArray(raw)) {
    return [];
  }
  const items: CharacterSentence[] = [];
  for (const entry of raw) {
    if (typeof entry !== 'object' || entry === null) {
      continue;
    }
    const candidate = entry as Partial<CharacterSentence>;
    if (typeof candidate.text !== 'string' || candidate.text.length === 0) {
      continue;
    }
    if (typeof candidate.meaning !== 'string' || candidate.meaning.length === 0) {
      continue;
    }
    items.push({
      text: candidate.text,
      ...(typeof candidate.reading === 'string' && candidate.reading.length > 0
        ? { reading: candidate.reading }
        : {}),
      meaning: candidate.meaning,
      language:
        typeof candidate.language === 'string' && candidate.language.length > 0
          ? candidate.language
          : 'en',
    });
  }
  return items;
}

interface CharacterCursor {
  languageCode: string;
  unicodeSequence: string;
  id: string;
}

interface LessonCursor {
  levelId: string;
  sortOrder: number;
  id: string;
}

interface StrokeDataCursor {
  createdAt: number;
  id: string;
}

interface UserCursor {
  createdAt: number;
  id: string;
}

/**
 * Admin service (PRD sections 20.9, 29.1, 29.3).
 * Handles character and lesson CRUD with transactional writes and audit logging.
 */
@Injectable()
export class AdminService {
  private readonly logger = new Logger(AdminService.name);

  constructor(
    private readonly prisma: PrismaService,
    private readonly audit: AdminAuditService,
  ) {}

  /**
   * Create character with optional readings and meanings (PRD 20.9, 29.1).
   * Atomic transaction: character + readings + meanings + audit log.
   */
  async createCharacter(
    adminUserId: string,
    dto: CreateCharacterDto,
  ): Promise<AdminCharacterResponse> {
    try {
      const result = await this.prisma.$transaction(async (tx) => {
        // Create character
        const character = await tx.character.create({
          data: {
            glyph: dto.glyph,
            unicodeSequence: dto.unicodeSequence,
            languageCode: dto.languageCode,
            scriptVariant: dto.scriptVariant,
            strokeCount: dto.strokeCount,
            meaningSummary: dto.meaningSummary ?? '',
            radical: dto.radical,
            status: dto.status ?? 'DRAFT',
            // Example sentences JSONB (optional; [] when not provided).
            sentences: (dto.sentences ?? []) as unknown as Prisma.InputJsonValue,
            ...(dto.curriculumMappings && dto.curriculumMappings.length > 0
              ? {
                  curriculumMappings: {
                    create: dto.curriculumMappings.map((m) => ({
                      trackId: m.trackId,
                      levelId: m.levelId,
                      curriculumVersion: m.curriculumVersion,
                      classification: m.classification,
                    })),
                  },
                }
              : {}),
          },
        });

        // Create readings if provided
        const readingRows =
          dto.readings?.map((r, idx) => ({
            characterId: character.id,
            readingType: r.type,
            reading: r.value,
            sortOrder: r.sortOrder ?? idx,
            notes: r.notes,
          })) ?? [];

        if (readingRows.length > 0) {
          await tx.characterReading.createMany({ data: readingRows });
        }

        // Create meanings if provided
        const meaningRows =
          dto.meanings?.map((m, idx) => ({
            characterId: character.id,
            meaning: m.meaning,
            language: m.language,
            sortOrder: m.sortOrder ?? idx,
          })) ?? [];

        if (meaningRows.length > 0) {
          await tx.characterMeaning.createMany({ data: meaningRows });
        }

        // Record audit log
        await this.audit.record(tx, {
          adminUserId,
          action: 'CHARACTER_CREATE',
          entityId: character.id,
          payload: {
            glyph: character.glyph,
            unicodeSequence: character.unicodeSequence,
            languageCode: character.languageCode,
            scriptVariant: character.scriptVariant,
            strokeCount: character.strokeCount,
            readingsCount: readingRows.length,
            meaningsCount: meaningRows.length,
          },
        });

        return character;
      });

      this.logger.log(`Created character ${result.id} (${result.glyph})`);

      return this.formatCharacterResponse(result.id);
    } catch (error) {
      if (error instanceof Prisma.PrismaClientKnownRequestError && error.code === 'P2002') {
        throw new ConflictException('Character with this language/script/unicode already exists');
      }
      throw error;
    }
  }

  /**
   * Update character metadata and optionally replace readings/meanings (PRD 20.9, 29.1).
   * Atomic transaction with audit logging.
   */
  async updateCharacter(
    adminUserId: string,
    characterId: string,
    dto: UpdateCharacterDto,
  ): Promise<AdminCharacterResponse> {
    const existing = await this.prisma.character.findUnique({
      where: { id: characterId },
    });

    if (!existing) {
      throw new NotFoundException('Character not found');
    }

    try {
      await this.prisma.$transaction(async (tx) => {
        // Update character fields
        const updateData: Prisma.CharacterUpdateInput = {};
        if (dto.glyph !== undefined) updateData.glyph = dto.glyph;
        if (dto.unicodeSequence !== undefined) updateData.unicodeSequence = dto.unicodeSequence;
        if (dto.languageCode !== undefined) updateData.languageCode = dto.languageCode;
        if (dto.scriptVariant !== undefined) updateData.scriptVariant = dto.scriptVariant;
        if (dto.strokeCount !== undefined) updateData.strokeCount = dto.strokeCount;
        if (dto.meaningSummary !== undefined) updateData.meaningSummary = dto.meaningSummary;
        if (dto.radical !== undefined) updateData.radical = dto.radical;
        if (dto.status !== undefined) updateData.status = dto.status;
        // Replace the sentences JSONB set when the collection is present
        // (empty array clears it); absent leaves existing sentences intact.
        if (dto.sentences !== undefined) {
          updateData.sentences = dto.sentences as unknown as Prisma.InputJsonValue;
        }

        if (Object.keys(updateData).length > 0) {
          await tx.character.update({
            where: { id: characterId },
            data: updateData,
          });
        }

        // Replace readings if provided
        if (dto.readings !== undefined) {
          await tx.characterReading.deleteMany({
            where: { characterId },
          });

          if (dto.readings.length > 0) {
            await tx.characterReading.createMany({
              data: dto.readings.map((r, idx) => ({
                characterId,
                readingType: r.type,
                reading: r.value,
                sortOrder: r.sortOrder ?? idx,
                notes: r.notes,
              })),
            });
          }
        }

        // Replace meanings if provided
        if (dto.meanings !== undefined) {
          await tx.characterMeaning.deleteMany({
            where: { characterId },
          });

          if (dto.meanings.length > 0) {
            await tx.characterMeaning.createMany({
              data: dto.meanings.map((m, idx) => ({
                characterId,
                meaning: m.meaning,
                language: m.language,
                sortOrder: m.sortOrder ?? idx,
              })),
            });
          }
        }

        // Replace curriculum mappings when present (empty array clears; absent leaves intact)
        if (dto.curriculumMappings !== undefined) {
          await tx.curriculumCharacterMapping.deleteMany({
            where: { characterId },
          });

          if (dto.curriculumMappings.length > 0) {
            await tx.curriculumCharacterMapping.createMany({
              data: dto.curriculumMappings.map((m) => ({
                characterId,
                trackId: m.trackId,
                levelId: m.levelId,
                curriculumVersion: m.curriculumVersion,
                classification: m.classification,
              })),
            });
          }
        }

        // Record audit log
        await this.audit.record(tx, {
          adminUserId,
          action: 'CHARACTER_UPDATE',
          entityId: characterId,
          payload: {
            changes: Object.keys(dto).filter((k) => k !== 'reason'),
            reason: dto.reason,
          },
        });
      });

      this.logger.log(`Updated character ${characterId}`);

      return this.formatCharacterResponse(characterId);
    } catch (error) {
      if (error instanceof Prisma.PrismaClientKnownRequestError && error.code === 'P2002') {
        throw new ConflictException('Character with this language/script/unicode already exists');
      }
      throw error;
    }
  }

  /**
   * Create lesson with optional character links (PRD 20.9, 29.1).
   * Atomic transaction with audit logging.
   */
  async createLesson(adminUserId: string, dto: CreateLessonDto): Promise<{ id: string }> {
    // Verify level exists
    const level = await this.prisma.learningLevel.findUnique({
      where: { id: dto.levelId },
      select: { id: true },
    });

    if (!level) {
      throw new NotFoundException('Level not found');
    }

    const result = await this.prisma.$transaction(async (tx) => {
      // Create lesson
      const lesson = await tx.lesson.create({
        data: {
          levelId: dto.levelId,
          title: dto.title,
          description: dto.description,
          sortOrder: dto.sortOrder,
          estimatedMinutes: dto.estimatedMinutes ?? 15,
          status: dto.status ?? 'DRAFT',
        },
      });

      // Create character links if provided
      if (dto.characters && dto.characters.length > 0) {
        await tx.lessonCharacter.createMany({
          data: dto.characters.map((c) => ({
            lessonId: lesson.id,
            characterId: c.characterId,
            sortOrder: c.sortOrder,
          })),
        });
      }

      // Record audit log
      await this.audit.record(tx, {
        adminUserId,
        action: 'LESSON_CREATE',
        entityId: lesson.id,
        payload: {
          levelId: lesson.levelId,
          title: lesson.title,
          charactersCount: dto.characters?.length ?? 0,
        },
      });

      return lesson;
    });

    this.logger.log(`Created lesson ${result.id} (${result.title})`);

    return { id: result.id };
  }

  /**
   * Update lesson and optionally replace character links (PRD 20.9, 29.1).
   * Atomic transaction with audit logging.
   */
  async updateLesson(
    adminUserId: string,
    lessonId: string,
    dto: UpdateLessonDto,
  ): Promise<{ id: string }> {
    const existing = await this.prisma.lesson.findUnique({
      where: { id: lessonId },
    });

    if (!existing) {
      throw new NotFoundException('Lesson not found');
    }

    // Verify new level exists if changing
    if (dto.levelId) {
      const level = await this.prisma.learningLevel.findUnique({
        where: { id: dto.levelId },
        select: { id: true },
      });

      if (!level) {
        throw new NotFoundException('Level not found');
      }
    }

    await this.prisma.$transaction(async (tx) => {
      // Update lesson fields
      const updateData: Prisma.LessonUpdateInput = {};
      if (dto.levelId !== undefined) updateData.level = { connect: { id: dto.levelId } };
      if (dto.title !== undefined) updateData.title = dto.title;
      if (dto.description !== undefined) updateData.description = dto.description;
      if (dto.sortOrder !== undefined) updateData.sortOrder = dto.sortOrder;
      if (dto.estimatedMinutes !== undefined) updateData.estimatedMinutes = dto.estimatedMinutes;
      if (dto.status !== undefined) updateData.status = dto.status;

      if (Object.keys(updateData).length > 0) {
        await tx.lesson.update({
          where: { id: lessonId },
          data: updateData,
        });
      }

      // Replace character links if provided
      if (dto.characters !== undefined) {
        await tx.lessonCharacter.deleteMany({
          where: { lessonId },
        });

        if (dto.characters.length > 0) {
          await tx.lessonCharacter.createMany({
            data: dto.characters.map((c) => ({
              lessonId,
              characterId: c.characterId,
              sortOrder: c.sortOrder,
            })),
          });
        }
      }

      // Record audit log
      await this.audit.record(tx, {
        adminUserId,
        action: 'LESSON_UPDATE',
        entityId: lessonId,
        payload: {
          changes: Object.keys(dto).filter((k) => k !== 'reason'),
          reason: dto.reason,
        },
      });
    });

    this.logger.log(`Updated lesson ${lessonId}`);

    return { id: lessonId };
  }

  /**
   * Format character response with readings and meanings for admin UI.
   */
  private async formatCharacterResponse(characterId: string): Promise<AdminCharacterResponse> {
    const character = await this.prisma.character.findUniqueOrThrow({
      where: { id: characterId },
      include: {
        readings: {
          orderBy: { sortOrder: 'asc' },
        },
        meanings: {
          orderBy: { sortOrder: 'asc' },
        },
      },
    });

    // Group readings by type for CharacterSummary
    const readingsGroup: Record<string, string[]> = {};
    character.readings.forEach((r) => {
      const key = r.readingType.toLowerCase();
      if (!readingsGroup[key]) readingsGroup[key] = [];
      readingsGroup[key].push(r.reading);
    });

    return {
      id: character.id,
      glyph: character.glyph,
      language: character.languageCode as 'ja' | 'zh',
      scriptVariant: character.scriptVariant,
      strokeCount: character.strokeCount,
      meanings: character.meanings.map((m) => m.meaning),
      readings: readingsGroup,
      unicodeSequence: character.unicodeSequence,
      meaningSummary: character.meaningSummary,
      radical: character.radical ?? undefined,
      readingRows: character.readings.map((r) => ({
        id: r.id,
        characterId: r.characterId,
        type: r.readingType,
        value: r.reading,
        sortOrder: r.sortOrder,
        notes: r.notes ?? undefined,
      })),
      meaningRows: character.meanings.map((m) => ({
        id: m.id,
        characterId: m.characterId,
        meaning: m.meaning,
        language: m.language,
        sortOrder: m.sortOrder,
      })),
    };
  }

  // ---------------------------------------------------------------------------
  // Admin list endpoints (PRD 29.1, 29.3, 20.10)
  // ---------------------------------------------------------------------------

  /**
   * GET /admin/characters — cursor-paginated admin character list.
   */
  async listCharacters(
    query: ListAdminCharactersQueryDto,
  ): Promise<PaginatedApiSuccess<AdminCharacterSummary>> {
    const limit = resolveLimit(query.limit);
    const cursor = query.cursor ? this.decodeCharacterCursor(query.cursor) : undefined;
    const search = query.q ? escapeLike(query.q) : undefined;

    // q and cursor both need OR clauses — nest under AND so page 2+ keeps the search filter.
    const and: Record<string, unknown>[] = [];
    if (search) {
      and.push({
        OR: [
          { glyph: { contains: search, mode: 'insensitive' as const } },
          { meaningSummary: { contains: search, mode: 'insensitive' as const } },
        ],
      });
    }
    if (cursor) {
      and.push({
        OR: [
          { languageCode: { gt: cursor.languageCode } },
          {
            languageCode: cursor.languageCode,
            unicodeSequence: { gt: cursor.unicodeSequence },
          },
          {
            languageCode: cursor.languageCode,
            unicodeSequence: cursor.unicodeSequence,
            id: { gt: cursor.id },
          },
        ],
      });
    }

    const where = {
      ...(query.language ? { languageCode: query.language } : {}),
      ...(query.scriptVariant ? { scriptVariant: query.scriptVariant } : {}),
      ...(query.status ? { status: query.status } : {}),
      ...(and.length > 0 ? { AND: and } : {}),
    };

    const rows = await this.prisma.character.findMany({
      where,
      orderBy: [{ languageCode: 'asc' }, { unicodeSequence: 'asc' }, { id: 'asc' }],
      take: limit + 1,
      select: {
        id: true,
        glyph: true,
        unicodeSequence: true,
        languageCode: true,
        scriptVariant: true,
        strokeCount: true,
        status: true,
        meaningSummary: true,
        radical: true,
        updatedAt: true,
      },
    });

    const hasMore = rows.length > limit;
    const page = hasMore ? rows.slice(0, limit) : rows;
    const last = page[page.length - 1];
    const nextCursor =
      hasMore && last
        ? this.encodeCharacterCursor({
            languageCode: last.languageCode,
            unicodeSequence: last.unicodeSequence,
            id: last.id,
          })
        : null;

    return {
      data: page.map((row) => ({
        id: row.id,
        glyph: row.glyph,
        languageCode: row.languageCode as 'ja' | 'zh',
        scriptVariant: row.scriptVariant,
        strokeCount: row.strokeCount,
        status: row.status,
        meaningSummary: row.meaningSummary,
        radical: row.radical ?? undefined,
        updatedAt: row.updatedAt.toISOString(),
      })),
      page: { limit, nextCursor },
    };
  }

  /**
   * GET /admin/characters/:id — full admin character detail for edit forms.
   */
  async getCharacterDetail(characterId: string): Promise<AdminCharacterDetail> {
    const character = await this.prisma.character.findUnique({
      where: { id: characterId },
      include: {
        readings: { orderBy: { sortOrder: 'asc' } },
        meanings: { orderBy: { sortOrder: 'asc' } },
        curriculumMappings: {
          include: {
            track: { select: { name: true } },
            level: { select: { name: true } },
          },
        },
      },
    });

    if (!character) {
      throw new NotFoundException('Character not found');
    }

    return {
      id: character.id,
      glyph: character.glyph,
      unicodeSequence: character.unicodeSequence,
      languageCode: character.languageCode as 'ja' | 'zh',
      scriptVariant: character.scriptVariant,
      strokeCount: character.strokeCount,
      meaningSummary: character.meaningSummary,
      radical: character.radical ?? undefined,
      status: character.status,
      readings: character.readings.map((r) => ({
        id: r.id,
        type: r.readingType,
        value: r.reading,
        sortOrder: r.sortOrder,
        notes: r.notes ?? undefined,
      })),
      meanings: character.meanings.map((m) => ({
        id: m.id,
        meaning: m.meaning,
        language: m.language,
        sortOrder: m.sortOrder,
      })),
      curriculumMappings: character.curriculumMappings.map((cm) => ({
        id: cm.id,
        trackId: cm.trackId,
        levelId: cm.levelId,
        curriculumVersion: cm.curriculumVersion,
        classification: cm.classification,
        trackName: cm.track.name,
        levelName: cm.level.name,
      })),
      sentences: normalizeSentencesForAdmin(character.sentences),
      updatedAt: character.updatedAt.toISOString(),
    };
  }

  /**
   * GET /admin/lessons — cursor-paginated admin lesson list.
   */
  async listLessons(
    query: ListAdminLessonsQueryDto,
  ): Promise<PaginatedApiSuccess<AdminLessonSummary>> {
    const limit = resolveLimit(query.limit);
    const cursor = query.cursor ? this.decodeLessonCursor(query.cursor) : undefined;
    const search = query.q ? escapeLike(query.q) : undefined;

    const and: Record<string, unknown>[] = [];
    if (search) {
      and.push({ title: { contains: search, mode: 'insensitive' as const } });
    }
    if (cursor) {
      and.push({
        OR: [
          { levelId: { gt: cursor.levelId } },
          {
            levelId: cursor.levelId,
            sortOrder: { gt: cursor.sortOrder },
          },
          {
            levelId: cursor.levelId,
            sortOrder: cursor.sortOrder,
            id: { gt: cursor.id },
          },
        ],
      });
    }

    const where = {
      ...(query.levelId ? { levelId: query.levelId } : {}),
      ...(query.trackId ? { level: { trackId: query.trackId } } : {}),
      ...(query.status ? { status: query.status } : {}),
      ...(and.length > 0 ? { AND: and } : {}),
    };

    const rows = await this.prisma.lesson.findMany({
      where,
      orderBy: [{ levelId: 'asc' }, { sortOrder: 'asc' }, { id: 'asc' }],
      take: limit + 1,
      select: {
        id: true,
        levelId: true,
        level: { select: { name: true, trackId: true } },
        title: true,
        description: true,
        sortOrder: true,
        estimatedMinutes: true,
        status: true,
        updatedAt: true,
        _count: {
          select: { lessonCharacters: true },
        },
      },
    });

    const hasMore = rows.length > limit;
    const page = hasMore ? rows.slice(0, limit) : rows;
    const last = page[page.length - 1];
    const nextCursor =
      hasMore && last
        ? this.encodeLessonCursor({
            levelId: last.levelId,
            sortOrder: last.sortOrder,
            id: last.id,
          })
        : null;

    return {
      data: page.map((row) => ({
        id: row.id,
        levelId: row.levelId,
        levelName: row.level.name,
        trackId: row.level.trackId,
        title: row.title,
        description: row.description ?? undefined,
        sortOrder: row.sortOrder,
        estimatedMinutes: row.estimatedMinutes,
        status: row.status,
        characterCount: row._count.lessonCharacters,
        updatedAt: row.updatedAt.toISOString(),
      })),
      page: { limit, nextCursor },
    };
  }

  /**
   * GET /admin/lessons/:id — admin lesson detail with ordered characters.
   */
  async getLessonDetail(lessonId: string): Promise<AdminLessonDetail> {
    const lesson = await this.prisma.lesson.findUnique({
      where: { id: lessonId },
      include: {
        level: { select: { name: true } },
        lessonCharacters: {
          orderBy: { sortOrder: 'asc' },
          include: {
            character: { select: { glyph: true } },
          },
        },
      },
    });

    if (!lesson) {
      throw new NotFoundException('Lesson not found');
    }

    return {
      id: lesson.id,
      levelId: lesson.levelId,
      levelName: lesson.level.name,
      title: lesson.title,
      description: lesson.description ?? undefined,
      sortOrder: lesson.sortOrder,
      estimatedMinutes: lesson.estimatedMinutes,
      status: lesson.status,
      characters: lesson.lessonCharacters.map((lc) => ({
        characterId: lc.characterId,
        glyph: lc.character.glyph,
        sortOrder: lc.sortOrder,
        isRequired: lc.isRequired,
      })),
      updatedAt: lesson.updatedAt.toISOString(),
    };
  }

  /**
   * GET /admin/stroke-data — cursor-paginated stroke-data pipeline list.
   */
  async listStrokeData(
    query: ListAdminStrokeDataQueryDto,
  ): Promise<PaginatedApiSuccess<AdminStrokeDataSetSummary>> {
    const limit = resolveLimit(query.limit);
    const cursor = query.cursor ? this.decodeStrokeDataCursor(query.cursor) : undefined;
    const search = query.q ? escapeLike(query.q) : undefined;

    // q and cursor both need OR clauses — nest under AND so page 2+ keeps the search filter.
    const and: Record<string, unknown>[] = [];
    if (search) {
      and.push({
        OR: [
          { character: { glyph: { contains: search, mode: 'insensitive' as const } } },
          { datasetVersion: { contains: search, mode: 'insensitive' as const } },
        ],
      });
    }
    if (cursor) {
      and.push({
        OR: [
          { createdAt: { lt: new Date(cursor.createdAt) } },
          { createdAt: new Date(cursor.createdAt), id: { lt: cursor.id } },
        ],
      });
    }

    const where = {
      ...(query.status ? { qualityStatus: this.mapPipelineStatusToQuality(query.status) } : {}),
      ...(query.scriptVariant ? { character: { scriptVariant: query.scriptVariant } } : {}),
      ...(and.length > 0 ? { AND: and } : {}),
    };

    const rows = await this.prisma.characterStrokeSet.findMany({
      where,
      orderBy: [{ createdAt: 'desc' }, { id: 'desc' }],
      take: limit + 1,
      select: {
        id: true,
        characterId: true,
        character: { select: { glyph: true, scriptVariant: true } },
        writingStandard: true,
        datasetVersion: true,
        qualityStatus: true,
        source: { select: { name: true } },
        createdAt: true,
      },
    });

    const hasMore = rows.length > limit;
    const page = hasMore ? rows.slice(0, limit) : rows;
    const last = page[page.length - 1];
    const nextCursor =
      hasMore && last
        ? this.encodeStrokeDataCursor({
            createdAt: last.createdAt.getTime(),
            id: last.id,
          })
        : null;

    return {
      data: page.map((row) => ({
        strokeSetId: row.id,
        characterId: row.characterId,
        glyph: row.character.glyph,
        scriptVariant: row.character.scriptVariant,
        writingStandard: row.writingStandard,
        datasetVersion: row.datasetVersion,
        status: this.mapQualityToPipelineStatus(row.qualityStatus),
        sourceName: row.source.name,
        createdAt: row.createdAt.toISOString(),
        publishedAt: null, // TODO: track publishedAt timestamp
      })),
      page: { limit, nextCursor },
    };
  }

  /**
   * GET /admin/users — cursor-paginated user account list.
   */
  async listUsers(query: ListAdminUsersQueryDto): Promise<PaginatedApiSuccess<AdminUserSummary>> {
    const limit = resolveLimit(query.limit);
    const cursor = query.cursor ? this.decodeUserCursor(query.cursor) : undefined;
    const search = query.q ? escapeLike(query.q) : undefined;

    // q and cursor both need OR clauses — nest under AND so page 2+ keeps the search filter.
    const and: Record<string, unknown>[] = [];
    if (search) {
      and.push({
        OR: [
          { email: { contains: search, mode: 'insensitive' as const } },
          { displayName: { contains: search, mode: 'insensitive' as const } },
        ],
      });
    }
    if (cursor) {
      and.push({
        OR: [
          { createdAt: { lt: new Date(cursor.createdAt) } },
          { createdAt: new Date(cursor.createdAt), id: { lt: cursor.id } },
        ],
      });
    }

    const where = {
      ...(query.role ? { role: query.role } : {}),
      ...(query.status ? { status: query.status } : {}),
      ...(and.length > 0 ? { AND: and } : {}),
    };

    const rows = await this.prisma.user.findMany({
      where,
      orderBy: [{ createdAt: 'desc' }, { id: 'desc' }],
      take: limit + 1,
      select: {
        id: true,
        email: true,
        displayName: true,
        role: true,
        status: true,
        createdAt: true,
        updatedAt: true,
      },
    });

    const hasMore = rows.length > limit;
    const page = hasMore ? rows.slice(0, limit) : rows;
    const last = page[page.length - 1];
    const nextCursor =
      hasMore && last
        ? this.encodeUserCursor({
            createdAt: last.createdAt.getTime(),
            id: last.id,
          })
        : null;

    return {
      data: page.map((row) => ({
        id: row.id,
        email: row.email,
        displayName: row.displayName,
        role: row.role,
        status: row.status,
        createdAt: row.createdAt.toISOString(),
        updatedAt: row.updatedAt.toISOString(),
      })),
      page: { limit, nextCursor },
    };
  }

  /**
   * PATCH /admin/users/:id — update user role and/or status with audit logging.
   */
  async updateUser(
    adminUserId: string,
    userId: string,
    dto: UpdateAdminUserDto,
  ): Promise<AdminUserSummary> {
    const existing = await this.prisma.user.findUnique({
      where: { id: userId },
    });

    if (!existing) {
      throw new NotFoundException('User not found');
    }

    const updateData: Prisma.UserUpdateInput = {};
    if (dto.role !== undefined) updateData.role = dto.role;
    if (dto.status !== undefined) updateData.status = dto.status;

    if (Object.keys(updateData).length === 0) {
      return {
        id: existing.id,
        email: existing.email,
        displayName: existing.displayName,
        role: existing.role,
        status: existing.status,
        createdAt: existing.createdAt.toISOString(),
        updatedAt: existing.updatedAt.toISOString(),
      };
    }

    const updated = await this.prisma.$transaction(async (tx) => {
      const user = await tx.user.update({
        where: { id: userId },
        data: updateData,
        select: {
          id: true,
          email: true,
          displayName: true,
          role: true,
          status: true,
          createdAt: true,
          updatedAt: true,
        },
      });

      await this.audit.record(tx, {
        adminUserId,
        action: 'USER_UPDATE' as AdminAuditAction,
        entityId: userId,
        payload: {
          changes: Object.keys(dto),
        },
      });

      return user;
    });

    this.logger.log(`Updated user ${userId}`);

    return {
      id: updated.id,
      email: updated.email,
      displayName: updated.displayName,
      role: updated.role,
      status: updated.status,
      createdAt: updated.createdAt.toISOString(),
      updatedAt: updated.updatedAt.toISOString(),
    };
  }

  // ---------------------------------------------------------------------------
  // Cursor encoding/decoding helpers
  // ---------------------------------------------------------------------------

  private encodeCharacterCursor(cursor: CharacterCursor): string {
    return Buffer.from(JSON.stringify(cursor)).toString('base64url');
  }

  private decodeCharacterCursor(encoded: string): CharacterCursor {
    try {
      const parsed = JSON.parse(Buffer.from(encoded, 'base64url').toString('utf-8'));
      if (
        typeof parsed !== 'object' ||
        parsed === null ||
        typeof parsed.languageCode !== 'string' ||
        typeof parsed.unicodeSequence !== 'string' ||
        typeof parsed.id !== 'string'
      ) {
        throw new Error('invalid cursor payload');
      }
      return parsed;
    } catch {
      throw new BadRequestException({
        code: 'INVALID_CURSOR',
        message: 'Malformed cursor',
      });
    }
  }

  private encodeLessonCursor(cursor: LessonCursor): string {
    return Buffer.from(JSON.stringify(cursor)).toString('base64url');
  }

  private decodeLessonCursor(encoded: string): LessonCursor {
    try {
      const parsed = JSON.parse(Buffer.from(encoded, 'base64url').toString('utf-8'));
      if (
        typeof parsed !== 'object' ||
        parsed === null ||
        typeof parsed.levelId !== 'string' ||
        typeof parsed.sortOrder !== 'number' ||
        typeof parsed.id !== 'string'
      ) {
        throw new Error('invalid cursor payload');
      }
      return parsed;
    } catch {
      throw new BadRequestException({
        code: 'INVALID_CURSOR',
        message: 'Malformed cursor',
      });
    }
  }

  private encodeStrokeDataCursor(cursor: StrokeDataCursor): string {
    return Buffer.from(JSON.stringify(cursor)).toString('base64url');
  }

  private decodeStrokeDataCursor(encoded: string): StrokeDataCursor {
    try {
      const parsed = JSON.parse(Buffer.from(encoded, 'base64url').toString('utf-8'));
      if (
        typeof parsed !== 'object' ||
        parsed === null ||
        typeof parsed.createdAt !== 'number' ||
        typeof parsed.id !== 'string'
      ) {
        throw new Error('invalid cursor payload');
      }
      return parsed;
    } catch {
      throw new BadRequestException({
        code: 'INVALID_CURSOR',
        message: 'Malformed cursor',
      });
    }
  }

  private encodeUserCursor(cursor: UserCursor): string {
    return Buffer.from(JSON.stringify(cursor)).toString('base64url');
  }

  private decodeUserCursor(encoded: string): UserCursor {
    try {
      const parsed = JSON.parse(Buffer.from(encoded, 'base64url').toString('utf-8'));
      if (
        typeof parsed !== 'object' ||
        parsed === null ||
        typeof parsed.createdAt !== 'number' ||
        typeof parsed.id !== 'string'
      ) {
        throw new Error('invalid cursor payload');
      }
      return parsed;
    } catch {
      throw new BadRequestException({
        code: 'INVALID_CURSOR',
        message: 'Malformed cursor',
      });
    }
  }

  /**
   * Map shared StrokeDataPipelineStatus to Prisma QualityStatus.
   */
  private mapPipelineStatusToQuality(
    status: string,
  ): 'UNVERIFIED' | 'REVIEWED' | 'VERIFIED' | 'REJECTED' {
    switch (status) {
      case 'DRAFT':
      case 'IMPORTED':
      case 'VALIDATING':
        return 'UNVERIFIED';
      case 'REVIEWED':
        return 'REVIEWED';
      case 'PUBLISHED':
        return 'VERIFIED';
      case 'REJECTED':
        return 'REJECTED';
      case 'SUPERSEDED':
        return 'REVIEWED'; // Treat superseded as reviewed for filtering
      default:
        return 'UNVERIFIED';
    }
  }

  /**
   * Map Prisma QualityStatus to shared StrokeDataPipelineStatus.
   */
  private mapQualityToPipelineStatus(
    quality: 'UNVERIFIED' | 'REVIEWED' | 'VERIFIED' | 'REJECTED',
  ): 'DRAFT' | 'IMPORTED' | 'VALIDATING' | 'REVIEWED' | 'PUBLISHED' | 'REJECTED' | 'SUPERSEDED' {
    switch (quality) {
      case 'UNVERIFIED':
        return 'IMPORTED';
      case 'REVIEWED':
        return 'REVIEWED';
      case 'VERIFIED':
        return 'PUBLISHED';
      case 'REJECTED':
        return 'REJECTED';
      default:
        return 'IMPORTED';
    }
  }
}
