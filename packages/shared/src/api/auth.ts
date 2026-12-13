/**
 * Auth and profile DTOs (PRD section 20.2).
 */

import type { LanguageCode, ScriptVariant, UserRole } from "../domain/types";

/** Register request body (PRD section 20.2). */
export interface RegisterRequest {
  email: string;
  password: string;
  displayName: string;
}

/** Public user shape returned by auth endpoints; never includes password hashes. */
export interface AuthUser {
  id: string;
  email: string;
  displayName: string;
}

/** Register / login success payload. */
export interface AuthResponse {
  user: AuthUser;
}

/** Login request body. */
export interface LoginRequest {
  email: string;
  password: string;
}

/** GET /users/me success payload. */
export interface UserProfile extends AuthUser {
  role: UserRole;
  preferredLanguage?: LanguageCode;
  preferredScriptVariant?: ScriptVariant;
  /** ISO-8601 UTC. */
  createdAt: string;
  /** ISO-8601 UTC. */
  updatedAt: string;
}

/** PATCH /users/me request body; all fields optional. */
export interface UpdateProfileRequest {
  displayName?: string;
  preferredLanguage?: LanguageCode;
  preferredScriptVariant?: ScriptVariant;
}

/** GET /users/me/settings success payload (PRD section 18.3 UsersModule). */
export interface UserSettings {
  preferredLanguage?: LanguageCode;
  preferredScriptVariant?: ScriptVariant;
}

/** PATCH /users/me/settings request body; all fields optional. */
export interface UpdateSettingsRequest {
  preferredLanguage?: LanguageCode;
  preferredScriptVariant?: ScriptVariant;
}
