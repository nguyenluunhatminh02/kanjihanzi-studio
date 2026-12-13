/**
 * Pure dashboard computations (PRD sections 10.2, 23.1, 23.3, 24.1-24.2).
 *
 * Free of React and IndexedDB so the logic can be unit tested in node.
 * Guest numbers are a learner convenience only; after sync the server
 * recalculates mastery and review schedules from its own policy (PRD 23.3).
 */

import type { LanguageCode, LessonSummary } from '@kanjihanzi/shared';
import { groupByCharacter, mergeRecordsForCharacter } from '../guest/mergeLogic';
import type { GuestProgressRecordWithSync } from '../guest/types';
import type {
  CurriculumTrackNode,
  DashboardLessonRef,
  GuestDashboardStats,
  GuestStatsRecord,
  LanguageStatsView,
  RecentPracticeEntry,
} from './types';

/**
 * A guest character counts as "due for review" once it has not been
 * practiced for 24 hours. Local-only approximation of the server spaced
 * repetition schedule (PRD 24.3), which takes over after sync.
 */
export const GUEST_REVIEW_WINDOW_MS = 24 * 60 * 60 * 1000;

/** Rows shown in the Recently Practiced tile (PRD section 10.2). */
export const RECENTLY_PRACTICED_LIMIT = 10;

/**
 * MVP mastery rule for local guest records (PRD section 24.2, simplified
 * to the aggregates the local store keeps): at least three attempts, at
 * least two passes, and a best score of 80 or higher.
 */
export const LOCAL_MASTERY_RULE = {
  minAttempts: 3,
  minSuccesses: 2,
  minBestScore: 80,
} as const;

/** Human-readable label for a language track. */
export function languageLabel(language: LanguageCode): string {
  return language === 'ja' ? 'Japanese' : 'Chinese';
}

/** True when a local aggregate meets the MVP mastery rule (PRD 24.2). */
export function isLocallyMastered(record: {
  practiceCount: number;
  successfulCount: number;
  bestScore: number;
}): boolean {
  return (
    record.practiceCount >= LOCAL_MASTERY_RULE.minAttempts &&
    record.successfulCount >= LOCAL_MASTERY_RULE.minSuccesses &&
    record.bestScore >= LOCAL_MASTERY_RULE.minBestScore
  );
}

function emptyLanguageStats(): LanguageStatsView {
  return {
    completedLessons: 0,
    totalLessons: 0,
    charactersMastered: 0,
    charactersLearning: 0,
  };
}

export interface ComputeGuestStatsOptions {
  /** Resolves a lesson id to its track language via the curriculum tree. */
  lessonLanguage?: (lessonId: string) => LanguageCode | undefined;
  /** Resolves a character id via GET /characters/:id when available. */
  characterLanguage?: (characterId: string) => LanguageCode | undefined;
  /** Injectable clock for deterministic tests. */
  now?: Date;
}

/**
 * Derive per-language dashboard stats from raw guest records.
 *
 * - Character counters aggregate duplicate records per character using the
 *   same merge rules as sync (PRD 23.3): counts summed, best score kept.
 * - Completed lessons are deduplicated by lesson id and attributed lesson
 *   language first, then the language of the practiced character.
 * - reviewDue counts characters untouched for GUEST_REVIEW_WINDOW_MS.
 */
export function computeGuestStats(
  records: readonly GuestStatsRecord[],
  options: ComputeGuestStatsOptions = {},
): GuestDashboardStats {
  const now = options.now ?? new Date();
  const stats: GuestDashboardStats = {
    japanese: emptyLanguageStats(),
    chinese: emptyLanguageStats(),
    unattributedCharacters: 0,
    unattributedLessons: 0,
    totalPracticedCharacters: 0,
    reviewDue: 0,
    recentlyPracticed: [],
  };

  if (records.length === 0) {
    return stats;
  }

  // Attribute each character once (first resolvable record wins).
  const languageByCharacter = new Map<string, LanguageCode>();
  const characterByLesson = new Map<string, string>();
  for (const record of records) {
    if (!languageByCharacter.has(record.characterId)) {
      const language =
        options.characterLanguage?.(record.characterId) ??
        (record.lessonId
          ? options.lessonLanguage?.(record.lessonId)
          : undefined);
      if (language) {
        languageByCharacter.set(record.characterId, language);
      }
    }
    if (record.lessonId) {
      characterByLesson.set(record.lessonId, record.characterId);
    }
  }

  // Completed lessons: unique by lesson id (PRD 10.2 lesson completion).
  const completedLessonIds = new Set<string>();
  for (const record of records) {
    if (record.lessonCompleted && record.lessonId) {
      completedLessonIds.add(record.lessonId);
    }
  }
  for (const lessonId of completedLessonIds) {
    const characterId = characterByLesson.get(lessonId);
    const language =
      options.lessonLanguage?.(lessonId) ??
      (characterId ? languageByCharacter.get(characterId) : undefined);
    const target = resolveLanguageTarget(stats, language);
    if (target) {
      target.completedLessons += 1;
    } else {
      stats.unattributedLessons += 1;
    }
  }

  // Character aggregates via the shared merge rules (dedup by recordId).
  const grouped = groupByCharacter(records as GuestProgressRecordWithSync[]);
  const nowMs = now.getTime();
  for (const [characterId, group] of grouped) {
    const merged = mergeRecordsForCharacter(group);
    const language = languageByCharacter.get(characterId);
    const target = resolveLanguageTarget(stats, language);

    if (target) {
      if (isLocallyMastered(merged)) {
        target.charactersMastered += 1;
      } else if (merged.practiceCount > 0) {
        target.charactersLearning += 1;
      }
    } else {
      stats.unattributedCharacters += 1;
    }

    stats.totalPracticedCharacters += 1;

    const entry: RecentPracticeEntry = {
      characterId,
      lastPracticedAt: merged.lastPracticedAt,
      language,
    };
    stats.recentlyPracticed.push(entry);

    const ageMs = Date.parse(merged.lastPracticedAt);
    if (Number.isFinite(ageMs) && nowMs - ageMs >= GUEST_REVIEW_WINDOW_MS) {
      stats.reviewDue += 1;
    }
  }

  stats.recentlyPracticed.sort((a, b) =>
    b.lastPracticedAt.localeCompare(a.lastPracticedAt),
  );
  stats.recentlyPracticed = stats.recentlyPracticed.slice(
    0,
    RECENTLY_PRACTICED_LIMIT,
  );

  return stats;
}

function resolveLanguageTarget(
  stats: GuestDashboardStats,
  language: LanguageCode | undefined,
): LanguageStatsView | null {
  if (language === 'ja') return stats.japanese;
  if (language === 'zh') return stats.chinese;
  return null;
}

/** Flatten the curriculum tree into ordered lessons (track, level, sort). */
export function flattenCurriculumLessons(
  tree: readonly CurriculumTrackNode[],
): DashboardLessonRef[] {
  const lessons: DashboardLessonRef[] = [];
  for (const { track, levels } of tree) {
    for (const { level, lessons: levelLessons } of levels) {
      for (const lesson of levelLessons) {
        lessons.push(toLessonRef(lesson, level.name, track));
      }
    }
  }
  return lessons;
}

function toLessonRef(
  lesson: LessonSummary,
  levelName: string,
  track: CurriculumTrackNode['track'],
): DashboardLessonRef {
  return {
    id: lesson.id,
    title: lesson.title,
    sortOrder: lesson.sortOrder,
    language: track.language,
    trackName: track.name,
    levelName,
  };
}

/**
 * Recommended next lesson for the Continue Learning card (PRD 10.2):
 * the first published lesson in curriculum order that is not completed.
 * Returns null when every lesson is done.
 */
export function recommendNextLesson(
  tree: readonly CurriculumTrackNode[],
  completedLessonIds: ReadonlySet<string>,
): DashboardLessonRef | null {
  for (const ref of flattenCurriculumLessons(tree)) {
    if (!completedLessonIds.has(ref.id)) {
      return ref;
    }
  }
  return null;
}

/** Published lesson totals per language track (progress bar denominators). */
export function countLessonsByLanguage(
  tree: readonly CurriculumTrackNode[],
): Record<LanguageCode, number> {
  const totals: Record<LanguageCode, number> = { ja: 0, zh: 0 };
  for (const { track, levels } of tree) {
    for (const { lessons } of levels) {
      totals[track.language] += lessons.length;
    }
  }
  return totals;
}

/** lesson id -> track language, used to attribute guest completions. */
export function buildLessonLanguageMap(
  tree: readonly CurriculumTrackNode[],
): Map<string, LanguageCode> {
  const map = new Map<string, LanguageCode>();
  for (const { track, levels } of tree) {
    for (const { lessons } of levels) {
      for (const lesson of lessons) {
        map.set(lesson.id, track.language);
      }
    }
  }
  return map;
}

/** Display name of the first track for a language (card subtitle). */
export function trackNameForLanguage(
  tree: readonly CurriculumTrackNode[],
  language: LanguageCode,
): string | undefined {
  return tree.find((node) => node.track.language === language)?.track.name;
}

/** Clamp a completion ratio to a 0-100 percentage. */
export function completionPercent(completed: number, total: number): number {
  if (total <= 0) return 0;
  return Math.min(100, Math.max(0, Math.round((completed / total) * 100)));
}
