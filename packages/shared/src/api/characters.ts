/**
 * Character, stroke-data, vocabulary and related-character DTOs
 * (PRD sections 20.4–20.5).
 */

import type {
  CharacterMeaning,
  CharacterReading,
  LanguageCode,
  ScriptVariant,
  StrokeQualityStatus,
} from '../domain/types';
import type { StrokeCoordinateSystem } from '../domain/stroke';

/** Readings grouped for compact list rendering (PRD section 20.4 example). */
export interface CharacterReadingsGroup {
  onyomi?: string[];
  kunyomi?: string[];
  pinyin?: string[];
  zhuyin?: string[];
}

/** Character list/search item. */
export interface CharacterSummary {
  id: string;
  glyph: string;
  language: LanguageCode;
  scriptVariant: ScriptVariant;
  strokeCount: number;
  meanings: string[];
  readings: CharacterReadingsGroup;
}

/** Query for GET /characters (PRD section 20.4 example). */
export interface ListCharactersQuery {
  language?: LanguageCode;
  /** Level code, e.g. "N5" or "BEGINNER". */
  level?: string;
  /** Free-text search over glyph / meanings. */
  q?: string;
  limit?: number;
  cursor?: string;
}

/**
 * One example sentence stored in characters.sentences (JSONB).
 * Coordinate shape shared by API payloads, seed data and the admin editor:
 * - `text`: the sentence itself, written in the character's language.
 * - `reading`: optional kana/pinyin/zhuyin-style reading of `text`.
 * - `meaning`: English translation of `text`.
 * - `language`: gloss language code of `meaning` (e.g. "en").
 */
export interface CharacterSentence {
  text: string;
  reading?: string;
  meaning: string;
  language: string;
}

/** Full character detail for GET /characters/:id. */
export interface CharacterDetail {
  id: string;
  glyph: string;
  unicodeSequence: string;
  language: LanguageCode;
  scriptVariant: ScriptVariant;
  strokeCount: number;
  radical?: string;
  meaningSummary?: string;
  writingStandard?: string;
  /** Optional mnemonic/story hint shown on the character detail page. */
  mnemonic?: string;
  meanings: CharacterMeaning[];
  readings: CharacterReading[];
  /** Example sentences; empty array when the character has none. */
  sentences: CharacterSentence[];
}

/** Stroke-asset metadata response (PRD section 20.5 example). */
export interface StrokeDataResponse {
  characterId: string;
  scriptVariant: ScriptVariant;
  writingStandard: string;
  datasetVersion: string;
  strokeCount: number;
  directionVerified: boolean;
  qualityStatus: StrokeQualityStatus;
  coordinateSystem: StrokeCoordinateSystem;
  /** Immutable, cacheable public asset URL. Never a private bucket URL. */
  assetUrl: string;
  /** Content hash, e.g. "sha256:...". */
  checksum: string;
  /**
   * Provenance: name of the dataset source (e.g. "KanjiVG", "hanzi-writer-data").
   * Optional for backward compatibility with older API responses.
   */
  sourceName?: string;
}

/** Vocabulary item linked from a character (PRD section 20.4). */
export interface CharacterVocabularyItem {
  id: string;
  term: string;
  reading?: string;
  meaning: string;
  language: LanguageCode;
}

/** Related-character item (shared forms across script variants). */
export interface RelatedCharacterItem {
  id: string;
  glyph: string;
  language: LanguageCode;
  scriptVariant: ScriptVariant;
  /** How this character relates, e.g. "SAME_UNICODE", "MEANING_ALIAS". */
  relation: string;
}
