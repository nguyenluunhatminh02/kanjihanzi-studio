/**
 * Sentence practice API service layer.
 * Wraps apiClient calls with typed request/response handling.
 *
 * Guest sessions issue an X-Sentence-Guest-Token at analyze time; session-scoped
 * calls attach it automatically via practice-session.service helpers.
 */

import { apiClient } from '@/lib/api/client';
import type {
  AnalyzeSentenceRequest,
  AnalyzeSentenceResponse,
  SentencePracticeSessionResponse,
  ListSentencePracticeSessionsResponse,
  CompleteSentencePracticeRequest,
  CompleteSentencePracticeResponse,
} from '../types';
import type { ApiSuccess } from '@kanjihanzi/shared';
import { setGuestToken, sessionHeadersFor } from './practice-session.service';

/**
 * POST /sentence-practice/analyze
 * Analyze a sentence and create a practice session.
 * Guest-safe: works without authentication; stores guestToken for later calls.
 */
export async function analyzeSentence(
  request: AnalyzeSentenceRequest,
): Promise<AnalyzeSentenceResponse> {
  const response = await apiClient.post<ApiSuccess<AnalyzeSentenceResponse>>(
    '/sentence-practice/analyze',
    request,
  );
  const data = response.data;
  if (data.guestToken) {
    setGuestToken(data.sessionId, data.guestToken);
  }
  return data;
}

/**
 * GET /sentence-practice/sessions/:sessionId
 * Get full session details with characters and attempts.
 */
export async function getSentenceSession(
  sessionId: string,
): Promise<SentencePracticeSessionResponse> {
  const response = await apiClient.get<ApiSuccess<SentencePracticeSessionResponse>>(
    `/sentence-practice/sessions/${encodeURIComponent(sessionId)}`,
    { headers: sessionHeadersFor(sessionId) },
  );
  return response.data;
}

/**
 * GET /sentence-practice/sessions
 * List all sentence practice sessions for the current user.
 */
export async function listSentenceSessions(): Promise<ListSentencePracticeSessionsResponse> {
  const response = await apiClient.get<ApiSuccess<ListSentencePracticeSessionsResponse>>(
    '/sentence-practice/sessions',
  );
  return response.data;
}

/**
 * POST /sentence-practice/sessions/:sessionId/complete
 * Mark a session as completed with optional final character statuses.
 */
export async function completeSentenceSession(
  sessionId: string,
  request: CompleteSentencePracticeRequest = {},
): Promise<CompleteSentencePracticeResponse> {
  const response = await apiClient.post<ApiSuccess<CompleteSentencePracticeResponse>>(
    `/sentence-practice/sessions/${encodeURIComponent(sessionId)}/complete`,
    request,
    { headers: sessionHeadersFor(sessionId) },
  );
  return response.data;
}
