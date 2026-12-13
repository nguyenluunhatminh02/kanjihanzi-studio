/**
 * Learning tracks feature data layer (TanStack Query).
 * Contracts from @kanjihanzi/shared (PRD sections 20.3, 10.3).
 *
 * Provides hooks for track selection, level browsing, lesson listing
 * and lesson detail with character sequences.
 */

import { useQuery } from "@tanstack/react-query";
import type {
  ApiSuccess,
  LanguageCode,
  LevelSummary,
  LessonDetail,
  LessonSummary,
  PaginatedApiSuccess,
  TrackDetail,
  TrackSummary,
} from "@kanjihanzi/shared";
import { apiClient } from "@/lib/api/client";

// ---------------------------------------------------------------------------
// Query keys
// ---------------------------------------------------------------------------

export const learningKeys = {
  tracks: {
    all: ["learning", "tracks"] as const,
    list: (filters?: { language?: LanguageCode }) =>
      ["learning", "tracks", "list", filters] as const,
    detail: (id: string) => ["learning", "tracks", "detail", id] as const,
  },
  levels: {
    all: ["learning", "levels"] as const,
    list: (trackId: string) =>
      ["learning", "levels", "list", trackId] as const,
  },
  lessons: {
    all: ["learning", "lessons"] as const,
    list: (levelId: string, filters?: { limit?: number; cursor?: string }) =>
      ["learning", "lessons", "list", levelId, filters] as const,
    detail: (lessonId: string) =>
      ["learning", "lessons", "detail", lessonId] as const,
  },
} as const;

// ---------------------------------------------------------------------------
// Fetchers
// ---------------------------------------------------------------------------

/** GET /tracks — optionally filtered by language. */
export async function fetchTracks(
  filters?: { language?: LanguageCode },
): Promise<TrackSummary[]> {
  const params = new URLSearchParams();
  if (filters?.language) params.set("language", filters.language);
  const qs = params.toString();
  const res = await apiClient.get<ApiSuccess<TrackSummary[]>>(
    `/tracks${qs ? `?${qs}` : ""}`,
  );
  return res.data;
}

/** GET /tracks/:id — track detail with embedded levels. */
export async function fetchTrackDetail(id: string): Promise<TrackDetail> {
  const res = await apiClient.get<ApiSuccess<TrackDetail>>(
    `/tracks/${encodeURIComponent(id)}`,
  );
  return res.data;
}

/** GET /tracks/:id/levels — ordered levels of a track. */
export async function fetchLevels(trackId: string): Promise<LevelSummary[]> {
  const res = await apiClient.get<ApiSuccess<LevelSummary[]>>(
    `/tracks/${encodeURIComponent(trackId)}/levels`,
  );
  return res.data;
}

/**
 * GET /levels/:id/lessons — cursor-paginated published lessons.
 * Fetches all pages to provide a flat list for the learning path UI.
 */
export async function fetchAllLessons(levelId: string): Promise<LessonSummary[]> {
  const allLessons: LessonSummary[] = [];
  let cursor: string | undefined;

  do {
    const params = new URLSearchParams();
    params.set("limit", "100");
    if (cursor) params.set("cursor", cursor);

    const res = await apiClient.get<PaginatedApiSuccess<LessonSummary>>(
      `/levels/${encodeURIComponent(levelId)}/lessons?${params.toString()}`,
    );
    allLessons.push(...res.data);
    cursor = res.page.nextCursor ?? undefined;
  } while (cursor);

  return allLessons;
}

/** GET /lessons/:id — lesson detail with ordered characters. */
export async function fetchLessonDetail(lessonId: string): Promise<LessonDetail> {
  const res = await apiClient.get<ApiSuccess<LessonDetail>>(
    `/lessons/${encodeURIComponent(lessonId)}`,
  );
  return res.data;
}

// ---------------------------------------------------------------------------
// Hooks
// ---------------------------------------------------------------------------

/** Fetch tracks, optionally filtered by language. */
export function useTracks(filters?: { language?: LanguageCode }) {
  return useQuery({
    queryKey: learningKeys.tracks.list(filters),
    queryFn: () => fetchTracks(filters),
  });
}

/**
 * Resolve a single track for a language.
 * Returns the first published track matching the language code.
 */
export function useTrackByLanguage(language: LanguageCode) {
  return useQuery({
    queryKey: learningKeys.tracks.list({ language }),
    queryFn: () => fetchTracks({ language }),
    select: (tracks) => tracks[0] ?? null,
  });
}

/** Fetch ordered levels for a track. */
export function useLevels(trackId: string | null | undefined) {
  return useQuery({
    queryKey: learningKeys.levels.list(trackId ?? ""),
    queryFn: () => fetchLevels(trackId!),
    enabled: !!trackId,
  });
}

/** Fetch all lessons for a level (auto-paginated). */
export function useLessons(levelId: string | null | undefined) {
  return useQuery({
    queryKey: learningKeys.lessons.list(levelId ?? ""),
    queryFn: () => fetchAllLessons(levelId!),
    enabled: !!levelId,
  });
}

/** Fetch lesson detail with character sequence. */
export function useLessonDetail(lessonId: string | null | undefined) {
  return useQuery({
    queryKey: learningKeys.lessons.detail(lessonId ?? ""),
    queryFn: () => fetchLessonDetail(lessonId!),
    enabled: !!lessonId,
  });
}

// ---------------------------------------------------------------------------
// Helpers
// ---------------------------------------------------------------------------

/** Map URL language segment to LanguageCode. */
export function parseLanguageParam(lang: string): LanguageCode | null {
  const normalized = lang.toLowerCase();
  if (normalized === "japanese" || normalized === "ja") return "ja";
  if (normalized === "chinese" || normalized === "zh") return "zh";
  return null;
}

/** Canonical URL segment for a language code. */
export function languageToPathSegment(code: LanguageCode): string {
  return code === "ja" ? "japanese" : "chinese";
}

/** Display label for a language code. */
export function languageDisplayName(code: LanguageCode): string {
  return code === "ja" ? "Japanese" : "Chinese";
}

/**
 * Parse a lesson title to extract unit and lesson parts.
 * Seed titles follow the pattern "Unit NN - Name - Lesson NN - Name".
 * Returns null if the title does not match the expected pattern.
 */
export function parseLessonTitle(title: string): {
  unit: string;
  lesson: string;
} | null {
  const match = title.match(/^(Unit \d+ - .+?) - (Lesson \d+ - .+)$/);
  if (match) {
    return { unit: match[1], lesson: match[2] };
  }
  return null;
}

/** Group lessons by unit heading, preserving sort order. */
export interface LessonUnitGroup {
  unitTitle: string;
  lessons: LessonSummary[];
}

export function groupLessonsByUnit(lessons: LessonSummary[]): LessonUnitGroup[] {
  const groups: LessonUnitGroup[] = [];
  let currentUnit: string | null = null;
  let currentLessons: LessonSummary[] = [];

  for (const lesson of lessons) {
    const parsed = parseLessonTitle(lesson.title);
    const unitTitle = parsed?.unit ?? "Lessons";

    if (unitTitle !== currentUnit) {
      if (currentLessons.length > 0) {
        groups.push({ unitTitle: currentUnit!, lessons: currentLessons });
      }
      currentUnit = unitTitle;
      currentLessons = [];
    }
    currentLessons.push(lesson);
  }

  if (currentLessons.length > 0) {
    groups.push({ unitTitle: currentUnit!, lessons: currentLessons });
  }

  return groups;
}

/** Find a level within a track by its code (case-insensitive). */
export function findLevelByCode(
  levels: LevelSummary[],
  code: string,
): LevelSummary | null {
  const normalized = code.toUpperCase();
  return levels.find((l) => l.code.toUpperCase() === normalized) ?? null;
}
