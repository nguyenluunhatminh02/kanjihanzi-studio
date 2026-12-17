import { BadRequestException, Injectable, NotFoundException } from '@nestjs/common';
import type {
  CharacterDetail,
  CharacterMeaning,
  CharacterReadingsGroup,
  CharacterReading,
  CharacterSentence,
  CharacterSummary,
  LanguageCode,
  PaginatedApiSuccess,
  RelatedCharacterItem,
  ScriptVariant,
} from '@kanjihanzi/shared';
import { PrismaService } from '../../prisma/prisma.service';
import type { ListCharactersQueryDto } from './dto/list-characters.query';

/** Default / maximum page sizes for the dictionary grid (PRD 20.10). */
const DEFAULT_LIMIT = 20;
const MAX_LIMIT = 100;

/**
 * Escape LIKE/ILIKE wildcards so the search term matches literally.
 * Without this, `%` and `_` in `q` act as wildcards (and `\` breaks patterns).
 */
function escapeLike(term: string): string {
  return term.replace(/[\\%_]/g, (ch) => `\\${ch}`);
}

/** Reading categories grouped for compact list rendering. */
type ReadingGroupKey = keyof CharacterReadingsGroup;

const READING_GROUP_BY_TYPE: Record<string, ReadingGroupKey> = {
  ONYOMI: 'onyomi',
  KUNYOMI: 'kunyomi',
  PINYIN: 'pinyin',
  ZHUYIN: 'zhuyin',
};

/**
 * Characters service (PRD sections 20.4, 20.10).
 * Public dictionary reads: cursor-paginated search/filter plus full detail.
 * Character pages are guest-accessible (PRD section 8.3).
 */
@Injectable()
export class CharactersService {
  constructor(private readonly prisma: PrismaService) {}

  /**
   * GET /characters — cursor-paginated search/filter.
   * Ordering is (languageCode, unicodeSequence, id) so the keyset cursor is
   * stable across pages and matches the dictionary's grouped display order.
   */
  async findAll(query: ListCharactersQueryDto): Promise<PaginatedApiSuccess<CharacterSummary>> {
    const limit = resolveLimit(query.limit);
    const cursor = query.cursor ? this.decodeCursor(query.cursor) : undefined;
    const search = query.q ? escapeLike(query.q) : undefined;

    // q and cursor both need OR clauses. Spreading both at the top level would
    // overwrite the search OR on page 2+ (last key wins), so nest them under AND.
    const and: Record<string, unknown>[] = [];
    if (search) {
      and.push({
        OR: [
          { glyph: { contains: search, mode: 'insensitive' as const } },
          {
            meanings: {
              some: {
                meaning: { contains: search, mode: 'insensitive' as const },
              },
            },
          },
          {
            readings: {
              some: {
                reading: { contains: search, mode: 'insensitive' as const },
              },
            },
          },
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
      // Public dictionary only shows PUBLISHED characters (PRD 8.3, 20.4).
      // DRAFT/ARCHIVED characters are internal or in-progress content.
      status: 'PUBLISHED' as const,
      ...(query.language ? { languageCode: query.language } : {}),
      ...(query.scriptVariant ? { scriptVariant: query.scriptVariant } : {}),
      ...(query.level ? { curriculumMappings: { some: { level: { code: query.level } } } } : {}),
      ...(and.length > 0 ? { AND: and } : {}),
    };

    const rows = await this.prisma.character.findMany({
      where,
      orderBy: [{ languageCode: 'asc' }, { unicodeSequence: 'asc' }, { id: 'asc' }],
      take: limit + 1,
      select: {
        id: true,
        glyph: true,
        languageCode: true,
        scriptVariant: true,
        strokeCount: true,
        unicodeSequence: true,
        meanings: {
          orderBy: { sortOrder: 'asc' },
          select: { meaning: true },
        },
        readings: {
          orderBy: [{ readingType: 'asc' }, { sortOrder: 'asc' }],
          select: { readingType: true, reading: true },
        },
      },
    });

    const hasMore = rows.length > limit;
    const page = hasMore ? rows.slice(0, limit) : rows;
    const last = page[page.length - 1];
    const nextCursor =
      hasMore && last
        ? this.encodeCursor({
            languageCode: last.languageCode,
            unicodeSequence: last.unicodeSequence,
            id: last.id,
          })
        : null;

    return {
      data: page.map((row) => this.toSummary(row)),
      page: { limit, nextCursor },
    };
  }

  /**
   * GET /characters/:id — full detail payload (PRD 20.4).
   * Includes ordered meanings and readings plus the latest writing standard
   * when a stroke asset has been published for the character, and the
   * optional example-sentence list from the characters.sentences JSONB column.
   */
  async findOne(id: string): Promise<CharacterDetail> {
    // Public detail is guest-facing — never expose DRAFT/ARCHIVED rows (PRD 8.3).
    const character = await this.prisma.character.findUnique({
      where: { id, status: 'PUBLISHED' },
      select: {
        id: true,
        glyph: true,
        unicodeSequence: true,
        languageCode: true,
        scriptVariant: true,
        strokeCount: true,
        radical: true,
        meaningSummary: true,
        sentences: true,
        meanings: {
          orderBy: { sortOrder: 'asc' },
          select: {
            id: true,
            characterId: true,
            meaning: true,
            language: true,
            sortOrder: true,
          },
        },
        readings: {
          orderBy: [{ readingType: 'asc' }, { sortOrder: 'asc' }],
          select: {
            id: true,
            characterId: true,
            readingType: true,
            reading: true,
            sortOrder: true,
            notes: true,
          },
        },
        strokeSets: {
          where: { qualityStatus: 'VERIFIED' },
          orderBy: { createdAt: 'desc' },
          take: 1,
          select: { writingStandard: true },
        },
      },
    });

    if (!character) {
      throw new NotFoundException({
        code: 'CHARACTER_NOT_FOUND',
        message: 'Character not found',
      });
    }

    const writingStandard = character.strokeSets[0]?.writingStandard;

    return {
      id: character.id,
      glyph: character.glyph,
      unicodeSequence: character.unicodeSequence,
      language: toLanguageCode(character.languageCode),
      scriptVariant: character.scriptVariant as ScriptVariant,
      strokeCount: character.strokeCount,
      ...(character.radical ? { radical: character.radical } : {}),
      ...(character.meaningSummary ? { meaningSummary: character.meaningSummary } : {}),
      ...(writingStandard ? { writingStandard } : {}),
      meanings: character.meanings.map((m): CharacterMeaning => ({
        id: m.id,
        characterId: m.characterId,
        meaning: m.meaning,
        language: m.language,
        sortOrder: m.sortOrder,
      })),
      readings: character.readings.map((r): CharacterReading => ({
        id: r.id,
        characterId: r.characterId,
        type: r.readingType as CharacterReading['type'],
        value: r.reading,
        sortOrder: r.sortOrder,
        ...(r.notes ? { notes: r.notes } : {}),
      })),
      sentences: normalizeSentences(character.sentences, character.languageCode),
    };
  }

  /** Map a database row onto the shared CharacterSummary contract. */
  private toSummary(row: {
    id: string;
    glyph: string;
    languageCode: string;
    scriptVariant: string;
    strokeCount: number;
    meanings: { meaning: string }[];
    readings: { readingType: string; reading: string }[];
  }): CharacterSummary {
    const grouped: CharacterReadingsGroup = {};
    for (const reading of row.readings) {
      const key = READING_GROUP_BY_TYPE[reading.readingType];
      if (!key) continue;
      (grouped[key] ??= []).push(reading.reading);
    }
    return {
      id: row.id,
      glyph: row.glyph,
      language: toLanguageCode(row.languageCode),
      scriptVariant: row.scriptVariant as ScriptVariant,
      strokeCount: row.strokeCount,
      meanings: row.meanings.map((m) => m.meaning),
      readings: grouped,
    };
  }

  /**
   * GET /characters/:id/related — related characters (PRD 20.4).
   * Returns characters that share the same radical or curriculum level,
   * limited to 10 results. Excludes the character itself.
   */
  async findRelated(characterId: string): Promise<RelatedCharacterItem[]> {
    // Public related list is guest-facing — only PUBLISHED targets/results (PRD 8.3).
    const character = await this.prisma.character.findUnique({
      where: { id: characterId, status: 'PUBLISHED' },
      select: {
        id: true,
        radical: true,
        curriculumMappings: {
          select: {
            levelId: true,
            trackId: true,
          },
        },
      },
    });

    if (!character) {
      throw new NotFoundException({
        code: 'CHARACTER_NOT_FOUND',
        message: 'Character not found',
      });
    }

    const levelIds = character.curriculumMappings.map((m) => m.levelId);
    const trackIds = character.curriculumMappings.map((m) => m.trackId);

    // Find related characters: same radical OR shared curriculum level
    const relatedCharacters = await this.prisma.character.findMany({
      where: {
        status: 'PUBLISHED',
        id: { not: characterId }, // Exclude self
        OR: [
          // Same radical (if character has a radical)
          ...(character.radical ? [{ radical: character.radical }] : []),
          // Shared curriculum level
          ...(levelIds.length > 0
            ? [
                {
                  curriculumMappings: {
                    some: {
                      levelId: { in: levelIds },
                    },
                  },
                },
              ]
            : []),
        ],
      },
      select: {
        id: true,
        glyph: true,
        languageCode: true,
        scriptVariant: true,
        radical: true,
        curriculumMappings: {
          where: {
            OR: [
              ...(levelIds.length > 0 ? [{ levelId: { in: levelIds } }] : []),
              ...(trackIds.length > 0 ? [{ trackId: { in: trackIds } }] : []),
            ],
          },
          select: {
            levelId: true,
            trackId: true,
          },
        },
      },
      take: 10,
      orderBy: [{ languageCode: 'asc' }, { glyph: 'asc' }],
    });

    // Map to RelatedCharacterItem with relation type
    return relatedCharacters.map((related) => {
      // Determine relation type
      let relation = 'CURRICULUM_LEVEL';
      if (character.radical && related.radical === character.radical) {
        relation = 'SAME_RADICAL';
      } else if (related.curriculumMappings.some((m) => levelIds.includes(m.levelId))) {
        relation = 'CURRICULUM_LEVEL';
      }

      return {
        id: related.id,
        glyph: related.glyph,
        language: toLanguageCode(related.languageCode),
        scriptVariant: related.scriptVariant as ScriptVariant,
        relation,
      };
    });
  }

  /** Encode the keyset cursor as an opaque base64url token. */
  private encodeCursor(cursor: {
    languageCode: string;
    unicodeSequence: string;
    id: string;
  }): string {
    return Buffer.from(JSON.stringify(cursor), 'utf8').toString('base64url');
  }

  /**
   * Decode the keyset cursor. Malformed cursors are a client error (400),
   * not a silent fallback to page one — otherwise clients can loop forever.
   */
  private decodeCursor(raw: string): {
    languageCode: string;
    unicodeSequence: string;
    id: string;
  } {
    try {
      const parsed = JSON.parse(Buffer.from(raw, 'base64url').toString('utf8')) as {
        languageCode?: unknown;
        unicodeSequence?: unknown;
        id?: unknown;
      };
      if (
        typeof parsed.languageCode === 'string' &&
        typeof parsed.unicodeSequence === 'string' &&
        typeof parsed.id === 'string'
      ) {
        return {
          languageCode: parsed.languageCode,
          unicodeSequence: parsed.unicodeSequence,
          id: parsed.id,
        };
      }
      throw new Error('invalid cursor payload');
    } catch {
      throw new BadRequestException({
        code: 'INVALID_CURSOR',
        message: 'Malformed cursor',
      });
    }
  }
}

/**
 * Coerce/validate `limit` before it reaches Prisma `take`.
 * Non-integers (e.g. `limit=abc` → NaN) must 400, not 500.
 */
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

/** Narrow the character language column to the shared contract. */
function toLanguageCode(code: string): LanguageCode {
  return code === 'zh' ? 'zh' : 'ja';
}

/**
 * Parse and validate the characters.sentences JSONB payload.
 * Malformed rows are skipped rather than failing the whole response, and
 * entries whose `language` is missing fall back to the character language.
 */
function normalizeSentences(raw: unknown, languageCode: string): CharacterSentence[] {
  if (!Array.isArray(raw)) {
    return [];
  }
  const fallbackLanguage = toLanguageCode(languageCode);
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
          : fallbackLanguage,
    });
  }
  return items;
}
