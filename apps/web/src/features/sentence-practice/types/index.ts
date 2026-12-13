/**
 * Re-export sentence practice types from shared package.
 */

export type {
  SentencePracticeLanguage,
  SentencePracticeScriptVariant,
  SentencePracticeSessionStatus,
  SentenceCharacterPracticeStatus,
  SentenceStrokeDataStatus,
  CharacterTokenType,
  CharacterToken,
  SentenceAnalysisResult,
  SentenceAnalysisCharacter,
  AnalyzeSentenceRequest,
  AnalyzeSentenceResponse,
  SentencePracticeProgress,
  SentencePracticeCharacterDto,
  SentencePracticeAttemptDto,
  SentencePracticeSessionDto,
  SentencePracticeSessionResponse,
  SentencePracticeSessionSummary,
  ListSentencePracticeSessionsResponse,
  CompleteSentencePracticeRequest,
  CompleteSentencePracticeResponse,
} from '@kanjihanzi/shared';

export {
  SENTENCE_PRACTICE_MAX_TEXT_LENGTH,
  analyzeSentenceRequestSchema,
  completeSentencePracticeRequestSchema,
} from '@kanjihanzi/shared';
