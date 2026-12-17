/**
 * Sentence-to-Handwriting contracts (analyze, session, progress, complete).
 * Foundation types shared by apps/web and apps/api.
 */

import type { ScriptVariant } from './domain/types';

/** Supported language tracks for sentence practice. */
export type SentencePracticeLanguage = 'ja' | 'zh';

/** Explicit script identity; reuse domain ScriptVariant values. */
export type SentencePracticeScriptVariant = ScriptVariant;

/** Lifecycle of a sentence practice session. */
export type SentencePracticeSessionStatus =
  'ANALYZING' | 'READY' | 'IN_PROGRESS' | 'COMPLETED' | 'FAILED';

/** Per-character practice status within a session. */
export type SentenceCharacterPracticeStatus =
  'NOT_STARTED' | 'IN_PROGRESS' | 'COMPLETED' | 'NEEDS_REVIEW' | 'UNSUPPORTED';

/** Availability of stroke data for a character. */
export type SentenceStrokeDataStatus = 'AVAILABLE' | 'MISSING' | 'UNVERIFIED';

/** Token type produced by the Unicode parser. */
export type CharacterTokenType =
  | 'KANJI'
  | 'HIRAGANA'
  | 'KATAKANA'
  | 'HANZI'
  | 'NUMBER'
  | 'LATIN'
  | 'PUNCTUATION'
  | 'WHITESPACE'
  | 'OTHER';

/** A single grapheme token with position and classification. */
export interface CharacterToken {
  /** Zero-based position within the token list (matches analysis position). */
  position: number;
  /** The grapheme as it appears in the normalized text. */
  character: string;
  type: CharacterTokenType;
  /** UTF-16 code units of the grapheme (may exceed 1 for surrogate pairs). */
  codePoints: number[];
  /** Start offset in the normalized string (UTF-16 code units). */
  start: number;
  /** End offset (exclusive) in the normalized string (UTF-16 code units). */
  end: number;
}

/** Result of parsing a sentence into tokens. */
export interface SentenceAnalysisResult {
  tokens: CharacterToken[];
  /** NFC-normalized input text. */
  normalized: string;
}

/** One analyzed character row returned by the analyze endpoint. */
export interface SentenceAnalysisCharacter {
  position: number;
  character: string;
  type: CharacterTokenType;
  characterId?: string;
  strokeCount?: number;
  strokeDataAvailable: boolean;
  status: SentenceCharacterPracticeStatus;
}

/** POST /sentence-practice/analyze request body. */
export interface AnalyzeSentenceRequest {
  text: string;
  language: SentencePracticeLanguage;
  scriptVariant: SentencePracticeScriptVariant;
}

/** POST /sentence-practice/analyze success payload. */
export interface AnalyzeSentenceResponse {
  sessionId: string;
  /** Present only for guest sessions (userId null). Clients must send it as X-Sentence-Guest-Token on subsequent requests. */
  guestToken?: string;
  originalText: string;
  totalCharacters: number;
  practiceableCharacters: number;
  unsupportedCharacters: number;
  characters: SentenceAnalysisCharacter[];
}

/** Progress counters for a session. */
export interface SentencePracticeProgress {
  completed: number;
  total: number;
  /** Characters that resolved to a published, practiceable record. */
  practiceable: number;
  percent: number;
}

/** Character row within a session detail response. */
export interface SentencePracticeCharacterDto {
  id: string;
  sessionId: string;
  position: number;
  character: string;
  characterId?: string | null;
  tokenIndex?: number | null;
  practiceStatus: SentenceCharacterPracticeStatus;
  strokeDataStatus: SentenceStrokeDataStatus;
  strokeCount?: number | null;
}

/** Per-character attempt recorded during a session. */
export interface SentencePracticeAttemptDto {
  id: string;
  sessionId: string;
  sentenceCharacterId: string;
  characterId?: string | null;
  writingAttemptId?: string | null;
  completedAt?: string | null;
  createdAt: string;
}

/** Session row returned by session endpoints. */
export interface SentencePracticeSessionDto {
  id: string;
  userId?: string | null;
  originalText: string;
  normalizedText: string;
  language: SentencePracticeLanguage;
  scriptVariant: SentencePracticeScriptVariant;
  status: SentencePracticeSessionStatus;
  createdAt: string;
  updatedAt: string;
}

/** GET /sentence-practice/:sessionId success payload. */
export interface SentencePracticeSessionResponse {
  session: SentencePracticeSessionDto;
  characters: SentencePracticeCharacterDto[];
  attempts: SentencePracticeAttemptDto[];
  progress: SentencePracticeProgress;
  /**
   * Present only on POST /sentence-practice/sessions for guest sessions —
   * the raw secret issued at create time (never returned by GET, which only
   * sees the stored SHA-256 hash). Clients must persist it for subsequent
   * X-Sentence-Guest-Token calls.
   */
  guestToken?: string;
}

/** GET /sentence-practice/sessions list item (summary without characters). */
export interface SentencePracticeSessionSummary {
  session: SentencePracticeSessionDto;
  progress: SentencePracticeProgress;
}

/** GET /sentence-practice/sessions success payload. */
export interface ListSentencePracticeSessionsResponse {
  sessions: SentencePracticeSessionSummary[];
}

/** POST /sentence-practice/:sessionId/complete request body. */
export interface CompleteSentencePracticeRequest {
  /** Optional client-reported final statuses keyed by position. */
  characterStatuses?: Array<{
    position: number;
    practiceStatus: SentenceCharacterPracticeStatus;
  }>;
}

/** POST /sentence-practice/:sessionId/complete success payload. */
export interface CompleteSentencePracticeResponse {
  session: SentencePracticeSessionDto;
  progress: SentencePracticeProgress;
}
