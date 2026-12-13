import { Injectable, NotFoundException } from '@nestjs/common';
import type { CharacterVocabularyItem, LanguageCode } from '@kanjihanzi/shared';
import { PrismaService } from '../../prisma/prisma.service';

/** One example word as stored in characters.vocabulary (JSONB). */
interface VocabularyEntry {
  term: string;
  reading?: string;
  meaning: string;
}

/**
 * Vocabulary service (PRD section 20.4, FR-010/FR-011 context).
 * Serves GET /characters/:id/vocabulary from the character's JSONB
 * example-vocabulary column. Entries are validated defensively: malformed
 * rows are skipped rather than failing the whole response.
 */
@Injectable()
export class VocabularyService {
  constructor(private readonly prisma: PrismaService) {}

  async findByCharacter(characterId: string): Promise<CharacterVocabularyItem[]> {
    const character = await this.prisma.character.findUnique({
      where: { id: characterId },
      select: { id: true, languageCode: true, vocabulary: true },
    });
    if (!character) {
      throw new NotFoundException({
        code: 'CHARACTER_NOT_FOUND',
        message: 'Character not found',
      });
    }
    return normalizeVocabulary(
      character.vocabulary,
      character.id,
      character.languageCode,
    );
  }
}

/** Narrow the character language column to the shared contract. */
function toLanguageCode(code: string): LanguageCode {
  return code === 'zh' ? 'zh' : 'ja';
}

/** Parse and validate the JSONB payload into API vocabulary items. */
function normalizeVocabulary(
  raw: unknown,
  characterId: string,
  languageCode: string,
): CharacterVocabularyItem[] {
  if (!Array.isArray(raw)) {
    return [];
  }
  const language = toLanguageCode(languageCode);
  const items: CharacterVocabularyItem[] = [];
  for (const [index, entry] of raw.entries()) {
    if (!isVocabularyEntry(entry)) {
      continue;
    }
    items.push({
      id: `${characterId}:${index}`,
      term: entry.term,
      ...(entry.reading !== undefined ? { reading: entry.reading } : {}),
      meaning: entry.meaning,
      language,
    });
  }
  return items;
}

/** Type guard for one JSONB vocabulary row. */
function isVocabularyEntry(value: unknown): value is VocabularyEntry {
  if (typeof value !== 'object' || value === null) {
    return false;
  }
  const candidate = value as Partial<VocabularyEntry>;
  if (typeof candidate.term !== 'string' || candidate.term.length === 0) {
    return false;
  }
  if (typeof candidate.meaning !== 'string' || candidate.meaning.length === 0) {
    return false;
  }
  if (
    candidate.reading !== undefined &&
    typeof candidate.reading !== 'string'
  ) {
    return false;
  }
  return true;
}
