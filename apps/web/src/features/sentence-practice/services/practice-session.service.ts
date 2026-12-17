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

/** sessionStorage key for the guest secret issued at analyze time. */
function guestTokenKey(sessionId: string): string {
  return `sentence-guest-token:${sessionId}`;
}

/** Read the guest secret for a session (null when absent). */
export function getGuestToken(sessionId: string): string | null {
  if (typeof sessionStorage === 'undefined') return null;
  try {
    return sessionStorage.getItem(guestTokenKey(sessionId));
  } catch {
    return null;
  }
}

/** Persist the guest secret after analyze. */
export function setGuestToken(sessionId: string, token: string): void {
  if (typeof sessionStorage === 'undefined') return;
  try {
    sessionStorage.setItem(guestTokenKey(sessionId), token);
  } catch {
    // ignore quota / private mode
  }
}

/** Remove the stored guest secret for a session (e.g. "New Sentence"). */
export function clearGuestToken(sessionId: string): void {
  if (typeof sessionStorage === 'undefined') return;
  try {
    sessionStorage.removeItem(guestTokenKey(sessionId));
  } catch {
    // ignore quota / private mode
  }
}

/** Headers for session-scoped calls (guest token when present). */
export function sessionHeadersFor(sessionId: string): Record<string, string> {
  const token = getGuestToken(sessionId);
  return token ? { 'X-Sentence-Guest-Token': token } : {};
}

/** Analyze a sentence and create a practice session. POST /sentence-practice/analyze */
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
 * Create a sentence practice session (optional, same as analyze).
 * POST /sentence-practice/sessions
 *
 * Guest sessions return the raw guestToken once — persist it like analyze
 * does so later X-Sentence-Guest-Token calls can authorize the session.
 */
export async function createSentenceSession(
  request: AnalyzeSentenceRequest,
): Promise<SentencePracticeSessionResponse> {
  const response = await apiClient.post<ApiSuccess<SentencePracticeSessionResponse>>(
    '/sentence-practice/sessions',
    request,
  );
  const data = response.data;
  if (data.guestToken) {
    setGuestToken(data.session.id, data.guestToken);
  }
  return data;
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
    { headers: sessionHeadersFor(sessionId) },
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
    { headers: sessionHeadersFor(sessionId) },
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
    { headers: sessionHeadersFor(sessionId) },
  );
  return response.data;
}

/**
 * Mark one session character as completed.
 * POST /sentence-practice/sessions/:sessionId/characters/:position/complete
 *
 * `writingAttemptId` links the completion to the writing_attempts ledger row
 * saved earlier in the submit flow (accepted by the API DTO alongside the
 * shared complete contract).
 */
export async function completeCharacter(
  sessionId: string,
  characterPosition: number,
  request: CompleteSentencePracticeRequest & {
    writingAttemptId?: string;
    /** Guest-only explicit evaluation claim; authed sessions use writingAttemptId. */
    clientResult?: 'PASSED';
  },
): Promise<CompleteSentencePracticeResponse> {
  const response = await apiClient.post<ApiSuccess<CompleteSentencePracticeResponse>>(
    `/sentence-practice/sessions/${sessionId}/characters/${characterPosition}/complete`,
    request,
    { headers: sessionHeadersFor(sessionId) },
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
    undefined,
    { headers: sessionHeadersFor(sessionId) },
  );
  return response.data;
}
