/**
 * Local types for the profile and settings feature.
 * Shared contracts live in @kanjihanzi/shared; this file only holds
 * UI-facing shapes that are not part of the API surface.
 */

import type { LanguageCode, ScriptVariant } from "@kanjihanzi/shared";

/** Display-name form state. */
export interface DisplayNameFormState {
  displayName: string;
}

/** Preferred language/script form state. */
export interface PreferencesFormState {
  preferredLanguage: LanguageCode | "";
  preferredScriptVariant: ScriptVariant | "";
}

/**
 * Payload assembled for the JSON data-export download.
 * Mirrors the learner's own progress visible to their account.
 */
export interface ProfileDataExport {
  /** Export format version for future migrations. */
  exportVersion: 1;
  /** ISO-8601 UTC timestamp when the export was generated. */
  exportedAt: string;
  profile: {
    id: string;
    email: string;
    displayName: string;
    role: string;
    preferredLanguage?: LanguageCode;
    preferredScriptVariant?: ScriptVariant;
    createdAt: string;
    updatedAt: string;
  };
  progress: {
    summary: unknown;
    characters: unknown[];
    lessons: unknown[];
  };
}

/** Label + value pair used by the account info list. */
export interface AccountInfoItem {
  label: string;
  value: string;
}
