import type { User } from '@prisma/client';
import type { AuthUser, UserProfile } from '@kanjihanzi/shared';

/** Public shape for auth responses; never includes password hashes (PRD 20.2). */
export function toAuthUser(user: User): AuthUser {
  return {
    id: user.id,
    email: user.email,
    displayName: user.displayName,
  };
}

/** Full profile for GET/PATCH /users/me (PRD 20.2). */
export function toUserProfile(user: User): UserProfile {
  return {
    ...toAuthUser(user),
    role: user.role,
    createdAt: user.createdAt.toISOString(),
    updatedAt: user.updatedAt.toISOString(),
  };
}

/** Lowercase and trim so uniqueness checks are case-insensitive. */
export function normalizeEmail(email: string): string {
  return email.trim().toLowerCase();
}
