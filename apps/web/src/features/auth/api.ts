/**
 * Auth API functions (PRD section 20.2).
 * Uses cookie-based sessions with credentials: 'include'.
 */

import { apiClient } from '@/lib/api/client';
import type { AuthResponse, LoginRequest, RegisterRequest, UserProfile } from '@kanjihanzi/shared';

/** POST /auth/register — create account and open session. */
export async function registerUser(data: RegisterRequest): Promise<AuthResponse> {
  const response = await apiClient.post<{ data: AuthResponse }>('/auth/register', data);
  return response.data;
}

/** POST /auth/login — authenticate and open session. */
export async function loginUser(data: LoginRequest): Promise<AuthResponse> {
  const response = await apiClient.post<{ data: AuthResponse }>('/auth/login', data);
  return response.data;
}

/** POST /auth/logout — end session and clear cookie. */
export async function logoutUser(): Promise<void> {
  await apiClient.post('/auth/logout');
}

/** GET /users/me — fetch current user profile. Returns null on 401 (unauthenticated). */
export async function getCurrentUser(): Promise<UserProfile | null> {
  // Skip fetch if no session cookie exists (guest user)
  if (typeof window !== 'undefined') {
    const hasSessionCookie = document.cookie.split(';').some(c =>
      c.trim().startsWith('session_id=') || c.trim().startsWith('connect.sid=')
    );
    if (!hasSessionCookie) {
      return null;
    }
  }

  try {
    const response = await apiClient.get<{ data: UserProfile }>('/users/me');
    return response.data;
  } catch (error) {
    // Return null for 401 (not authenticated) instead of throwing
    // This prevents TanStack Query retry loops on unauthenticated visits
    if (error instanceof Error && 'statusCode' in error && (error as any).statusCode === 401) {
      // Cache the null result immediately so other observers don't refetch
      if (typeof window !== 'undefined') {
        const { getQueryClient } = await import('@/lib/api/hooks/queryClient');
        const queryClient = getQueryClient();
        queryClient.setQueryData(['session', 'current'], null);
      }
      return null;
    }
    throw error;
  }
}
