/**
 * Admin module response types (PRD sections 20.9, 29).
 * Local to the admin module; promote to packages/shared when a web client
 * needs to import them (TODO: shared admin response contracts).
 */

import type {
  CharacterMeaning,
  CharacterReading,
  CharacterSentence,
  CharacterSummary,
  ContentStatus,
  LanguageCode,
  ScriptVariant,
  StrokeDataPipelineStatus,
} from '@kanjihanzi/shared';

/** Account lifecycle status (mirrors Prisma UserStatus). */
export type AdminUserStatus = 'ACTIVE' | 'DISABLED';

/**
 * Audit actions recorded in admin_audit_logs (PRD section 29.3).
 * Keep in sync with AdminAuditService.record call sites.
 */
export type AdminAuditAction =
  | 'CHARACTER_CREATE'
  | 'CHARACTER_UPDATE'
  | 'LESSON_CREATE'
  | 'LESSON_UPDATE'
  | 'LESSON_CHARACTERS_ASSIGN'
  | 'STROKE_DATA_IMPORT'
  | 'STROKE_DATA_VALIDATE'
  | 'STROKE_DATA_PUBLISH'
  | 'USER_UPDATE';

/**
 * Character payload returned by admin create/update.
 * Structurally extends CharacterSummary (grouped readings + meaning strings)
 * and adds full rows plus metadata needed by edit forms.
 */
export interface AdminCharacterResponse extends CharacterSummary {
  unicodeSequence: string;
  meaningSummary?: string;
  radical?: string;
  /** Full reading rows with sortOrder/notes for edit forms. */
  readingRows: CharacterReading[];
  /** Full meaning rows with language/sortOrder for edit forms. */
  meaningRows: CharacterMeaning[];
}

/** Admin character list row (GET /admin/characters). */
export interface AdminCharacterSummary {
  id: string;
  glyph: string;
  languageCode: LanguageCode;
  scriptVariant: ScriptVariant;
  strokeCount: number;
  status: ContentStatus;
  meaningSummary?: string;
  radical?: string;
  /** ISO-8601 UTC. */
  updatedAt: string;
}

/** Admin character detail for edit forms (GET /admin/characters/:id). */
export interface AdminCharacterDetail {
  id: string;
  glyph: string;
  unicodeSequence: string;
  languageCode: LanguageCode;
  scriptVariant: ScriptVariant;
  strokeCount: number;
  meaningSummary?: string;
  radical?: string;
  /** Optional mnemonic/story hint (shared with public CharacterDetail). */
  mnemonic?: string;
  status: ContentStatus;
  readings: Array<{
    id?: string;
    type: string;
    value: string;
    sortOrder: number;
    notes?: string;
  }>;
  meanings: Array<{
    id?: string;
    meaning: string;
    language: string;
    sortOrder: number;
  }>;
  curriculumMappings: Array<{
    id?: string;
    trackId: string;
    levelId: string;
    curriculumVersion: string;
    classification: string;
    trackName?: string;
    levelName?: string;
  }>;
  /** Example sentences (characters.sentences JSONB); empty array when none. */
  sentences: CharacterSentence[];
  /** ISO-8601 UTC. */
  updatedAt: string;
}

/** Admin lesson list row (GET /admin/lessons). */
export interface AdminLessonSummary {
  id: string;
  levelId: string;
  levelName?: string;
  trackId?: string;
  title: string;
  description?: string;
  sortOrder: number;
  estimatedMinutes?: number;
  status: ContentStatus;
  characterCount: number;
  /** ISO-8601 UTC. */
  updatedAt: string;
}

/** Admin lesson detail with ordered characters (GET /admin/lessons/:id). */
export interface AdminLessonDetail {
  id: string;
  levelId: string;
  levelName?: string;
  title: string;
  description?: string;
  sortOrder: number;
  estimatedMinutes?: number;
  status: ContentStatus;
  characters: Array<{
    characterId: string;
    glyph: string;
    sortOrder: number;
    isRequired?: boolean;
  }>;
  /** ISO-8601 UTC. */
  updatedAt: string;
}

/** Stroke-data pipeline row (GET /admin/stroke-data). */
export interface AdminStrokeDataSetSummary {
  strokeSetId: string;
  characterId: string;
  glyph: string;
  scriptVariant: ScriptVariant;
  writingStandard: string;
  datasetVersion: string;
  status: StrokeDataPipelineStatus;
  sourceName: string;
  /** ISO-8601 UTC. */
  createdAt: string;
  /** ISO-8601 UTC; null until published. */
  publishedAt: string | null;
}

/** Admin user list row (GET /admin/users). */
export interface AdminUserSummary {
  id: string;
  email: string;
  displayName: string;
  role: 'USER' | 'ADMIN';
  status: AdminUserStatus;
  /** ISO-8601 UTC. */
  createdAt: string;
  /** ISO-8601 UTC. */
  updatedAt: string;
}

/** One row returned by GET /admin/audit-logs. */
export interface AdminAuditLogItem {
  id: string;
  adminUserId: string;
  action: AdminAuditAction | string;
  entityId: string;
  payload: Record<string, unknown>;
  /** ISO-8601 UTC. */
  createdAt: string;
}
