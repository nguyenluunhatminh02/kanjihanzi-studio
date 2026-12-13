/**
 * Auth API functions (PRD section 20.2).
 * Uses cookie-based sessions with credentials: 'include'.
 */

import { apiClient } from '@/lib/api/client';
import type {
  AuthResponse,
  LoginRequest,
  RegisterRequest,
  UserProfile,
} from '@kanjihanzi/shared';

/** POST /auth/register — create account and open session. */
export async function registerUser(
  data: RegisterRequest,
): Promise<AuthResponse> {
  const response = await apiClient.post<{ data: AuthResponse }>(
    '/auth/register',
    data,
  );
  return response.data;
}

/** POST /auth/login — authenticate and open session. */
export async function loginUser(data: LoginRequest): Promise<AuthResponse> {
  const response = await apiClient.post<{ data: AuthResponse }>(
    '/auth/login',
    data,
  );
  return response.data;
}

/** POST /auth/logout — end session and clear cookie. */
export async function logoutUser(): Promise<void> {
  await apiClient.post('/auth/logout');
}

/** GET /users/me — fetch current user profile. */
export async function getCurrentUser(): Promise<UserProfile> {
  const response = await apiClient.get<{ data: UserProfile }>('/users/me');
  return response.data;
}
