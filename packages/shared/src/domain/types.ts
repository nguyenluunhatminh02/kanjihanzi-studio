/**
 * Core domain types shared by apps/web and apps/api.
 * Source: PRD Appendix A, sections 6, 16, 17, 19, 24.
 */

/** Supported language tracks. */
export type LanguageCode = 'ja' | 'zh';

/** Explicit script identity; Unicode equality does not imply linguistic equivalence. */
export type ScriptVariant =
  | 'JAPANESE_KANJI'
  | 'CHINESE_SIMPLIFIED'
  | 'CHINESE_TRADITIONAL'
  | 'HIRAGANA'
  | 'KATAKANA';

/** Stable identity of a character record (PRD Appendix A.1). */
export interface CharacterIdentity {
  id: string;
  glyph: string;
  unicodeSequence: string;
  languageCode: LanguageCode;
  scriptVariant: ScriptVariant;
  writingStandard?: string;
}

/** Reading categories (PRD Appendix A.2). */
export type ReadingType = 'ONYOMI' | 'KUNYOMI' | 'PINYIN' | 'ZHUYIN' | 'OTHER';

/** A single reading row for a character. */
export interface CharacterReading {
  id: string;
  characterId: string;
  type: ReadingType;
  value: string;
  sortOrder: number;
  notes?: string;
}

/** Meaning/gloss row (PRD section 19.2 character_meanings). */
export interface CharacterMeaning {
  id: string;
  characterId: string;
  meaning: string;
  /** Gloss language, e.g. "en" or "vi". */
  language: string;
  sortOrder: number;
}

/** Content publication lifecycle for tracks and lessons. */
export type ContentStatus = 'DRAFT' | 'PUBLISHED' | 'ARCHIVED';

/** User role (PRD section 22.2). */
export type UserRole = 'USER' | 'ADMIN';

/** Character progress status per user (PRD Appendix A.4). */
export type CharacterProgressStatus = 'NEW' | 'LEARNING' | 'REVIEW' | 'MASTERED';

/** Writing practice mode (PRD Appendix A.3; review mode maps to spaced-repetition practice). */
export type PracticeMode = 'TRACE' | 'FREEHAND' | 'REVIEW';

/** Outcome of a completed writing attempt. */
export type PracticeResult = 'PASSED' | 'NEEDS_IMPROVEMENT' | 'INCOMPLETE';

/** Saved attempt summary (PRD Appendix A.3). */
export interface PracticeAttemptSummary {
  idempotencyKey: string;
  characterId: string;
  lessonId?: string;
  mode: PracticeMode;
  datasetVersion: string;
  algorithmVersion: string;
  totalStrokes: number;
  passedStrokes: number;
  mistakeCount: number;
  overallScore: number;
  durationMs: number;
  result: PracticeResult;
}

/** Review scheduling outcome (PRD section 24.3). */
export type ReviewOutcome = 'FAILED' | 'DIFFICULT' | 'GOOD' | 'EASY';

/** Suggested action attached to a due review item (PRD section 20.8). */
export type ReviewSuggestedAction = 'PRACTICE' | 'REVIEW' | 'FOCUS_MISTAKES';

/** Stroke-asset quality tier (PRD section 16.8). */
export type StrokeQualityStatus = 'VERIFIED' | 'REVIEWED' | 'UNVERIFIED';

/**
 * Where an attempt's pass/fail verdict was produced (PR-1 F-01).
 * SERVER = re-verified server-side (SERVER_EVAL_VERIFY); CLIENT_LOCAL =
 * browser-side evaluation only (ADR-002 default).
 */
export type EvaluationSource = 'SERVER' | 'CLIENT_LOCAL';
