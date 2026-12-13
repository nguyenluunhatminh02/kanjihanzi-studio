/**
 * Sentence practice feature module.
 *
 * Exports components, hooks, services, and types for the sentence-to-handwriting
 * practice workflow (PRD sections 10.7, 16.9, 20.7).
 */

// Components
export { SentenceInput } from './components/SentenceInput';
export { LanguageSelector } from './components/LanguageSelector';
export { SentenceAnalysis } from './components/SentenceAnalysis';
export { CharacterSequence } from './components/CharacterSequence';
export { CharacterCard } from './components/CharacterCard';

// Hooks
export {
  useAnalyzeSentence,
  useSentenceSession,
  detectLanguageHint,
  sentencePracticeKeys,
} from './hooks/useSentenceAnalysis';

// Services
export {
  analyzeSentence,
  getSentenceSession,
  listSentenceSessions,
  completeSentenceSession,
} from './services/sentence-api';

// Store
export { useSentencePracticeStore } from './stores/sentence-practice.store';
export type {
  SentencePracticeState,
  CharacterFilters,
  SelectionMode,
} from './stores/sentence-practice.store';

// Types (re-export from shared)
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
} from './types';

export {
  SENTENCE_PRACTICE_MAX_TEXT_LENGTH,
  analyzeSentenceRequestSchema,
  completeSentencePracticeRequestSchema,
} from './types';
