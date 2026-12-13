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
  meanings: CharacterMeaning[];
  readings: CharacterReading[];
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
