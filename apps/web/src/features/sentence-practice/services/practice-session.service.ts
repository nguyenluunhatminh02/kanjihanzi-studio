/**
 * Sentence practice session service layer.
 * Handles API calls for session management, character completion, and progress tracking.
 */

import type {
  AnalyzeSentenceRequest,
  AnalyzeSentenceResponse,
  ApiSuccess,
  CompleteSentencePracticeRequest,
  CompleteSentencePracticeResponse,
  SentencePracticeCharacterDto,
  SentencePracticeProgress,
  SentencePracticeSessionDto,
  SentencePracticeSessionResponse,
} from '@kanjihanzi/shared';
import { apiClient } from '@/lib/api/client';

/**
 * Analyze a sentence and create a practice session.
 * POST /sentence-practice/analyze
 */
export async function analyzeSentence(
  request: AnalyzeSentenceRequest,
): Promise<AnalyzeSentenceResponse> {
  const response = await apiClient.post<ApiSuccess<AnalyzeSentenceResponse>>(
    '/sentence-practice/analyze',
    request,
  );
  return response.data;
}

/**
 * Create a sentence practice session (optional, same as analyze).
 * POST /sentence-practice/sessions
 */
export async function createSentenceSession(
  request: AnalyzeSentenceRequest,
): Promise<SentencePracticeSessionResponse> {
  const response = await apiClient.post<ApiSuccess<SentencePracticeSessionResponse>>(
    '/sentence-practice/sessions',
    request,
  );
  return response.data;
}

/**
 * Get a practice session with characters and attempts.
 * GET /sentence-practice/sessions/:sessionId
 */
export async function getSentenceSession(
  sessionId: string,
): Promise<SentencePracticeSessionResponse> {
  const response = await apiClient.get<ApiSuccess<SentencePracticeSessionResponse>>(
    `/sentence-practice/sessions/${sessionId}`,
  );
  return response.data;
}

/**
 * List practice characters for a session.
 * GET /sentence-practice/sessions/:sessionId/characters
 */
export async function listSessionCharacters(
  sessionId: string,
): Promise<SentencePracticeCharacterDto[]> {
  const response = await apiClient.get<ApiSuccess<SentencePracticeCharacterDto[]>>(
    `/sentence-practice/sessions/${sessionId}/characters`,
  );
  return response.data;
}

/**
 * Get practice progress counters.
 * GET /sentence-practice/sessions/:sessionId/progress
 */
export async function getSessionProgress(sessionId: string): Promise<SentencePracticeProgress> {
  const response = await apiClient.get<ApiSuccess<SentencePracticeProgress>>(
    `/sentence-practice/sessions/${sessionId}/progress`,
  );
  return response.data;
}

/**
 * Mark one session character as completed.
 * POST /sentence-practice/sessions/:sessionId/characters/:position/complete
 */
export async function completeCharacter(
  sessionId: string,
  characterPosition: number,
  request: CompleteSentencePracticeRequest,
): Promise<CompleteSentencePracticeResponse> {
  const response = await apiClient.post<ApiSuccess<CompleteSentencePracticeResponse>>(
    `/sentence-practice/sessions/${sessionId}/characters/${characterPosition}/complete`,
    request,
  );
  return response.data;
}

/**
 * Adopt a guest sentence-practice session (authenticated users only).
 * POST /sentence-practice/sessions/:sessionId/sync
 */
export async function syncSession(sessionId: string): Promise<SentencePracticeSessionDto> {
  const response = await apiClient.post<ApiSuccess<SentencePracticeSessionDto>>(
    `/sentence-practice/sessions/${sessionId}/sync`,
  );
  return response.data;
}
