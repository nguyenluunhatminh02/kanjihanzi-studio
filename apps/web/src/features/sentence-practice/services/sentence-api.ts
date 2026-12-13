/**
 * Sentence practice API service layer.
 * Wraps apiClient calls with typed request/response handling.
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

/**
 * POST /sentence-practice/analyze
 * Analyze a sentence and create a practice session.
 * Guest-safe: works without authentication.
 */
export async function analyzeSentence(
  request: AnalyzeSentenceRequest,
): Promise<AnalyzeSentenceResponse> {
  const response = await apiClient.post<AnalyzeSentenceResponse>(
    '/sentence-practice/analyze',
    request,
  );
  return response;
}

/**
 * GET /sentence-practice/:sessionId
 * Get full session details with characters and attempts.
 */
export async function getSentenceSession(
  sessionId: string,
): Promise<SentencePracticeSessionResponse> {
  const response = await apiClient.get<SentencePracticeSessionResponse>(
    `/sentence-practice/${encodeURIComponent(sessionId)}`,
  );
  return response;
}

/**
 * GET /sentence-practice/sessions
 * List all sentence practice sessions for the current user.
 */
export async function listSentenceSessions(): Promise<ListSentencePracticeSessionsResponse> {
  const response = await apiClient.get<ListSentencePracticeSessionsResponse>(
    '/sentence-practice/sessions',
  );
  return response;
}

/**
 * POST /sentence-practice/:sessionId/complete
 * Mark a session as completed with optional final character statuses.
 */
export async function completeSentenceSession(
  sessionId: string,
  request: CompleteSentencePracticeRequest = {},
): Promise<CompleteSentencePracticeResponse> {
  const response = await apiClient.post<CompleteSentencePracticeResponse>(
    `/sentence-practice/${encodeURIComponent(sessionId)}/complete`,
    request,
  );
  return response;
}
