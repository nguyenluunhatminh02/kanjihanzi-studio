/**
 * Learning track, level and lesson DTOs (PRD section 20.3).
 */

import type { ContentStatus, LanguageCode } from "../domain/types";

/** Level reference embedded in a track list item (PRD section 20.3 example). */
export interface TrackLevelRef {
  code: string;
  name: string;
}

/** Track list item. */
export interface TrackSummary {
  id: string;
  code: string;
  name: string;
  language: LanguageCode;
  levels: TrackLevelRef[];
}

/** Track detail (extends summary with optional metadata). */
export interface TrackDetail extends TrackSummary {
  curriculumVersion?: string;
  description?: string;
  status: ContentStatus;
}

/** Query for GET /tracks. */
export interface ListTracksQuery {
  language?: LanguageCode;
}

/** Level list item for GET /tracks/:id/levels. */
export interface LevelSummary {
  id: string;
  trackId: string;
  code: string;
  name: string;
  sortOrder: number;
  description?: string;
}

/** Lesson list item for GET /levels/:id/lessons. */
export interface LessonSummary {
  id: string;
  levelId: string;
  title: string;
  sortOrder: number;
  estimatedMinutes?: number;
  status: ContentStatus;
}

/** Character reference inside a lesson detail. */
export interface LessonCharacterRef {
  characterId: string;
  glyph: string;
  sortOrder: number;
}

/** Lesson detail for GET /lessons/:id. */
export interface LessonDetail extends LessonSummary {
  description?: string;
  characters: LessonCharacterRef[];
}

/** Success payload for POST /lessons/:id/complete. */
export interface CompleteLessonResponse {
  lessonId: string;
  completed: boolean;
  /** ISO-8601 UTC; present when a completion was recorded. */
  completedAt?: string;
}
