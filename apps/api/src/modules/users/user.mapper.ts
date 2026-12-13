import type { User } from '@prisma/client';
import type {
  LanguageCode,
  ScriptVariant,
  UserProfile,
  UserSettings,
} from '@kanjihanzi/shared';

/** Narrow the free-form preferred_language column to the shared contract. */
function toLanguageCode(value: string | null | undefined): LanguageCode | undefined {
  return value === 'ja' || value === 'zh' ? value : undefined;
}

/** Full profile for GET/PATCH /users/me (PRD section 20.2). */
export function toUserProfile(user: User): UserProfile {
  return {
    id: user.id,
    email: user.email,
    displayName: user.displayName,
    role: user.role,
    preferredLanguage: toLanguageCode(user.preferredLanguage),
    preferredScriptVariant: user.preferredScriptVariant ?? undefined,
    createdAt: user.createdAt.toISOString(),
    updatedAt: user.updatedAt.toISOString(),
  };
}

/** Focused settings payload for GET/PATCH /users/me/settings (PRD 18.3). */
export function toUserSettings(user: User): UserSettings {
  return {
    preferredLanguage: toLanguageCode(user.preferredLanguage),
    preferredScriptVariant: (user.preferredScriptVariant as ScriptVariant | null) ?? undefined,
  };
}
