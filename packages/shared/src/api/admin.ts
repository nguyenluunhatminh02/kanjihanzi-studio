/**
 * Admin CMS DTOs (PRD sections 20.9, 29.1–29.3).
 * All admin endpoints require role-based authorization and audit logging.
 */

import type { ContentStatus, LanguageCode, ReadingType, ScriptVariant } from '../domain/types';
import type { ReferenceStroke, StrokeCoordinateSystem } from '../domain/stroke';
import type { CharacterSentence } from './characters';

/** Reading row accepted when creating or replacing character readings. */
export interface AdminCharacterReadingInput {
  type: ReadingType;
  value: string;
  sortOrder?: number;
  notes?: string;
}

/** Meaning row accepted when creating or replacing character meanings. */
export interface AdminCharacterMeaningInput {
  meaning: string;
  language: string;
  sortOrder?: number;
}

/** Curriculum mapping row attached to a character (FR-015). */
export interface AdminCurriculumMappingInput {
  trackId: string;
  levelId: string;
  curriculumVersion: string;
  classification: string;
}

/**
 * POST /admin/characters request body.
 * When `readings`, `meanings` or `curriculumMappings` are present they
 * replace the existing rows for that collection; omitting a collection on
 * PATCH leaves it unchanged.
 */
export interface CreateCharacterRequest {
  glyph: string;
  unicodeSequence: string;
  languageCode: LanguageCode;
  scriptVariant: ScriptVariant;
  strokeCount: number;
  meaningSummary?: string;
  radical?: string;
  writingStandard?: string;
  /** Publish state (DRAFT | PUBLISHED | ARCHIVED). */
  status?: ContentStatus;
  readings?: AdminCharacterReadingInput[];
  meanings?: AdminCharacterMeaningInput[];
  curriculumMappings?: AdminCurriculumMappingInput[];
  /**
   * Example sentences stored on the character (JSONB). Present on create and
   * on PATCH when the collection should be replaced (empty array clears it);
   * omitting it on PATCH leaves the existing sentences unchanged.
   */
  sentences?: CharacterSentence[];
}

/** PATCH /admin/characters/:id request body; all fields optional. */
export type UpdateCharacterRequest = Partial<CreateCharacterRequest>;

/** Reading row returned by GET /admin/characters/:id. */
export interface AdminCharacterReadingRow extends AdminCharacterReadingInput {
  id?: string;
  sortOrder: number;
}

/** Meaning row returned by GET /admin/characters/:id. */
export interface AdminCharacterMeaningRow extends AdminCharacterMeaningInput {
  id?: string;
  sortOrder: number;
}

/** Curriculum mapping row returned by GET /admin/characters/:id. */
export interface AdminCurriculumMappingRow extends AdminCurriculumMappingInput {
  id?: string;
  /** Denormalized labels for list/edit UI. */
  trackName?: string;
  levelName?: string;
}

/**
 * Full character payload for admin edit forms (GET /admin/characters/:id).
 * Superset of public CharacterDetail with status and curriculum mappings.
 */
export interface AdminCharacterDetail {
  id: string;
  glyph: string;
  unicodeSequence: string;
  languageCode: LanguageCode;
  scriptVariant: ScriptVariant;
  strokeCount: number;
  meaningSummary?: string;
  radical?: string;
  writingStandard?: string;
  /** Optional mnemonic/story hint (shared with public CharacterDetail). */
  mnemonic?: string;
  status: ContentStatus;
  readings: AdminCharacterReadingRow[];
  meanings: AdminCharacterMeaningRow[];
  curriculumMappings: AdminCurriculumMappingRow[];
  /** Example sentences (JSONB); empty array when none are set. */
  sentences: CharacterSentence[];
  /** ISO-8601 UTC. */
  updatedAt: string;
}

/** POST /admin/lessons request body. */
export interface CreateLessonRequest {
  levelId: string;
  title: string;
  description?: string;
  sortOrder: number;
  estimatedMinutes?: number;
  status?: ContentStatus;
  /** Optional ordered character links to create with the lesson. */
  characters?: Array<{ characterId: string; sortOrder: number }>;
}

/** PATCH /admin/lessons/:id request body; all fields optional. */
export type UpdateLessonRequest = Partial<Omit<CreateLessonRequest, 'levelId'>> & {
  levelId?: string;
};

/** Character link row on an admin lesson detail. */
export interface AdminLessonCharacterLink {
  characterId: string;
  glyph: string;
  sortOrder: number;
  isRequired?: boolean;
}

/** Admin lesson list row (GET /admin/lessons); includes drafts. */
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

/** Query for GET /admin/lessons. */
export interface ListAdminLessonsQuery {
  levelId?: string;
  trackId?: string;
  status?: ContentStatus;
  q?: string;
  limit?: number;
  cursor?: string;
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
  characters: AdminLessonCharacterLink[];
  /** ISO-8601 UTC. */
  updatedAt: string;
}

/** Source provenance for an imported stroke dataset (PRD section 21). */
export interface StrokeDatasetSource {
  name: string;
  url?: string;
  license?: string;
  notes?: string;
}

/**
 * POST /admin/stroke-data/import request body.
 * Geometry must match the declared coordinate system; the server validates
 * before storing a draft asset version.
 */
export interface ImportStrokeDataRequest {
  characterId: string;
  scriptVariant: ScriptVariant;
  writingStandard: string;
  datasetVersion: string;
  coordinateSystem: StrokeCoordinateSystem;
  strokeCount: number;
  strokes: ReferenceStroke[];
  source: StrokeDatasetSource;
}

/** Validation issue returned by stroke-data validation. */
export interface StrokeDataValidationIssue {
  code: string;
  message: string;
  strokeIndex?: number;
}

/** POST /admin/stroke-data/:id/validate success payload. */
export interface ValidateStrokeDataResponse {
  strokeSetId: string;
  valid: boolean;
  issues: StrokeDataValidationIssue[];
}

/** POST /admin/stroke-data/:id/publish success payload. */
export interface PublishStrokeDataResponse {
  strokeSetId: string;
  datasetVersion: string;
  /** ISO-8601 UTC. */
  publishedAt: string;
}

/* -------------------------------------------------------------------------- */
/*  Admin list endpoints (PRD 29.1, 29.3, 22.2)                               */
/* -------------------------------------------------------------------------- */

/**
 * Admin character list row (GET /admin/characters).
 * Superset of the public CharacterSummary: includes internal status and
 * provenance fields that editors need but learners never see.
 */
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

/** Query for GET /admin/characters. */
export interface ListAdminCharactersQuery {
  language?: LanguageCode;
  scriptVariant?: ScriptVariant;
  status?: ContentStatus;
  q?: string;
  limit?: number;
  cursor?: string;
}

/**
 * Stroke-data pipeline row (GET /admin/stroke-data).
 * Mirrors the DRAFT → IMPORTED → VALIDATING → REVIEWED → PUBLISHED → SUPERSEDED
 * state machine from PRD section 29.2.
 */
export type StrokeDataPipelineStatus =
  'DRAFT' | 'IMPORTED' | 'VALIDATING' | 'REVIEWED' | 'PUBLISHED' | 'REJECTED' | 'SUPERSEDED';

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

/** Query for GET /admin/stroke-data. */
export interface ListAdminStrokeDataQuery {
  status?: StrokeDataPipelineStatus;
  scriptVariant?: ScriptVariant;
  q?: string;
  limit?: number;
  cursor?: string;
}

/** Account lifecycle status (mirrors Prisma UserStatus, PRD 19.2 users). */
export type AdminUserStatus = 'ACTIVE' | 'DISABLED';

/**
 * Admin user list row (GET /admin/users).
 * Excludes password hashes and session tokens; role and status are
 * editable server-side via PATCH /admin/users/:id.
 */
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

/** Query for GET /admin/users. */
export interface ListAdminUsersQuery {
  role?: 'USER' | 'ADMIN';
  status?: AdminUserStatus;
  q?: string;
  limit?: number;
  cursor?: string;
}

/**
 * PATCH /admin/users/:id request body; all fields optional.
 * Role changes and enable/disable are recorded in the audit log (PRD 29.3).
 */
export interface UpdateAdminUserRequest {
  role?: 'USER' | 'ADMIN';
  status?: AdminUserStatus;
}

/**
 * Audit log entry (GET /admin/audit, PRD section 29.3).
 * Append-only; never contains secrets or unnecessary personal details.
 */
export interface AdminAuditEntry {
  id: string;
  adminUserId: string;
  action: string;
  entityId: string;
  entityType: string;
  previousVersionId?: string | null;
  newVersionId?: string | null;
  reason?: string | null;
  /** ISO-8601 UTC. */
  createdAt: string;
}

/** Query for GET /admin/audit. */
export interface ListAdminAuditQuery {
  action?: string;
  entityType?: string;
  adminUserId?: string;
  limit?: number;
  cursor?: string;
}
