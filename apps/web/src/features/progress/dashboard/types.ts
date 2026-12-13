/**
 * Dashboard view models (PRD section 10.2).
 *
 * Curriculum node types mirror the public track -> level -> lesson tree;
 * guest stats mirror what the IndexedDB store can prove locally.
 */

import type {
  GuestProgressRecord,
  LanguageCode,
  LessonSummary,
  LevelSummary,
  TrackSummary,
} from '@kanjihanzi/shared';

/** One level of the curriculum tree with its published lessons ordered. */
export interface CurriculumLevelNode {
  level: LevelSummary;
  lessons: LessonSummary[];
}

/** One learning track with ordered levels (PRD section 10.3). */
export interface CurriculumTrackNode {
  track: TrackSummary;
  levels: CurriculumLevelNode[];
}

/** Recommended next lesson surfaced by the Continue Learning card. */
export interface DashboardLessonRef {
  id: string;
  title: string;
  /** Lesson sort order within its level; rendered as "Lesson 04". */
  sortOrder: number;
  language: LanguageCode;
  trackName: string;
  levelName: string;
}

/** A character row on the Recently Practiced tile. */
export interface RecentPracticeEntry {
  characterId: string;
  /** ISO-8601 UTC. */
  lastPracticedAt: string;
  language?: LanguageCode;
  /** Resolved via GET /characters/:id when the source row lacks a glyph. */
  glyph?: string;
}

/**
 * Local-only dashboard stats derived from guest IndexedDB records
 * (PRD sections 9.4, 23.1). The server remains authoritative after sync.
 */
export interface GuestDashboardStats {
  japanese: LanguageStatsView;
  chinese: LanguageStatsView;
  /** Characters whose language could not be resolved from local data. */
  unattributedCharacters: number;
  /** Completed lessons whose language could not be resolved. */
  unattributedLessons: number;
  totalPracticedCharacters: number;
  /** Local review estimate (see GUEST_REVIEW_WINDOW_MS). */
  reviewDue: number;
  recentlyPracticed: RecentPracticeEntry[];
}

/** Per-language counters shared by server summary rows and guest rows. */
export interface LanguageStatsView {
  completedLessons: number;
  totalLessons: number;
  charactersMastered: number;
  charactersLearning: number;
}

/** Records accepted by computeGuestStats (sync metadata is optional). */
export type GuestStatsRecord = Pick<
  GuestProgressRecord,
  | 'recordId'
  | 'characterId'
  | 'practiceCount'
  | 'successfulCount'
  | 'bestScore'
  | 'lastPracticedAt'
  | 'lessonCompleted'
  | 'lessonId'
>;
