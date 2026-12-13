/**
 * Progress DTOs including guest sync (PRD sections 20.7, 23.1–23.3).
 */

import type { CharacterProgressStatus, LanguageCode } from "../domain/types";

/** Per-language dashboard counters (PRD section 20.7 example). */
export interface LanguageProgressStats {
  completedLessons: number;
  totalLessons: number;
  charactersLearning: number;
  charactersMastered: number;
}

/** GET /progress/summary success payload. */
export interface ProgressSummary {
  japanese: LanguageProgressStats;
  chinese: LanguageProgressStats;
  reviewDue: number;
}

/** GET /progress/tracks/:id success payload. */
export interface TrackProgress {
  trackId: string;
  completedLessons: number;
  totalLessons: number;
  charactersLearning: number;
  charactersMastered: number;
}

/** Per-character progress row (PRD section 19.2 user_character_progress). */
export interface CharacterProgress {
  characterId: string;
  glyph?: string;
  language?: LanguageCode;
  status: CharacterProgressStatus;
  practiceCount: number;
  successfulCount: number;
  masteryScore?: number;
  /** ISO-8601 UTC. */
  lastPracticedAt?: string;
  /** ISO-8601 UTC. */
  updatedAt: string;
}

/** Query for GET /progress/characters. */
export interface ListCharacterProgressQuery {
  status?: CharacterProgressStatus;
  language?: LanguageCode;
  limit?: number;
  cursor?: string;
}

/** Lesson completion row for GET /progress/lessons. */
export interface LessonCompletion {
  lessonId: string;
  title?: string;
  completed: boolean;
  /** ISO-8601 UTC. */
  completedAt?: string;
}

/**
 * Guest progress record as stored locally (PRD section 23.1).
 * `recordId` is a client-generated stable ID used for sync deduplication
 * (PRD section 23.3).
 */
export interface GuestProgressRecord {
  /** Client stable identity for this record; required for dedup. */
  recordId: string;
  schemaVersion: number;
  characterId: string;
  practiceCount: number;
  successfulCount: number;
  bestScore: number;
  /** ISO-8601 UTC. */
  lastPracticedAt: string;
  lessonCompleted: boolean;
  /** Present when `lessonCompleted` refers to a specific lesson. */
  lessonId?: string;
}

/**
 * POST /progress/sync request body (PRD section 23.2).
 * Bounded batch; server validates IDs and payload limits.
 */
export interface SyncProgressRequest {
  /** Client-generated batch identity for idempotent import. */
  batchId: string;
  records: GuestProgressRecord[];
}

/** Canonical progress returned after a merge (PRD section 23.2 step 7). */
export interface SyncProgressResponse {
  batchId: string;
  importedRecords: number;
  /** Records skipped because their recordId was already synchronized. */
  skippedRecords: number;
  characters: CharacterProgress[];
  lessons: LessonCompletion[];
}
