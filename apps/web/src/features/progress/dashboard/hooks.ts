"use client";

/**
 * Dashboard data hooks (PRD section 10.2).
 *
 * Authenticated users fetch from /progress/summary via TanStack Query.
 * Guests compute stats locally from IndexedDB records.
 */

import { useQuery, useQueries } from "@tanstack/react-query";
import { apiClient } from "@/lib/api/client";
import { queryKeys } from "@/lib/api/hooks/queryKeys";
import { useSession } from "@/features/auth/useSession";
import { useGuestProgress } from "../guest/hooks";
import type {
  ApiSuccess,
  ProgressSummary,
  TrackSummary,
  LevelSummary,
  LessonSummary,
} from "@kanjihanzi/shared";
import {
  computeGuestStats,
  recommendNextLesson,
  countLessonsByLanguage,
  buildLessonLanguageMap,
} from "./stats";
import type {
  CurriculumTrackNode,
  GuestDashboardStats,
} from "./types";

/**
 * Fetch progress summary for authenticated users (PRD 20.7).
 */
export function useProgressSummary() {
  return useQuery({
    queryKey: queryKeys.progress.summary(),
    queryFn: () => apiClient.get<ApiSuccess<ProgressSummary>>("/progress/summary"),
    select: (data) => data.data,
  });
}

/**
 * Fetch all tracks with their levels and lessons for curriculum tree.
 */
export function useCurriculumTree() {
  const tracksQuery = useQuery({
    queryKey: queryKeys.tracks.lists(),
    queryFn: () => apiClient.get<ApiSuccess<TrackSummary[]>>("/tracks"),
    select: (data) => data.data,
  });

  const trackIds = tracksQuery.data?.map((t) => t.id) ?? [];

  const levelsQueries = useQueries({
    queries: trackIds.map((trackId) => ({
      queryKey: queryKeys.levels.list(trackId),
      queryFn: () =>
        apiClient.get<ApiSuccess<LevelSummary[]>>(`/tracks/${trackId}/levels`),
      select: (data: ApiSuccess<LevelSummary[]>) => data.data,
      enabled: !!trackId,
    })),
  });

  const levelIds = levelsQueries.flatMap((q, idx) =>
    (q.data ?? []).map((level) => ({
      levelId: level.id,
      trackId: trackIds[idx],
    }))
  );

  const lessonsQueries = useQueries({
    queries: levelIds.map(({ levelId }) => ({
      queryKey: queryKeys.lessons.list(levelId),
      queryFn: () =>
        apiClient.get<ApiSuccess<LessonSummary[]>>(`/levels/${levelId}/lessons`),
      select: (data: ApiSuccess<LessonSummary[]>) => data.data,
      enabled: !!levelId,
    })),
  });

  const isLoading =
    tracksQuery.isLoading ||
    levelsQueries.some((q) => q.isLoading) ||
    lessonsQueries.some((q) => q.isLoading);

  const isError =
    tracksQuery.isError ||
    levelsQueries.some((q) => q.isError) ||
    lessonsQueries.some((q) => q.isError);

  // Build curriculum tree
  const tree: CurriculumTrackNode[] = [];
  if (tracksQuery.data) {
    for (let tIdx = 0; tIdx < tracksQuery.data.length; tIdx++) {
      const track = tracksQuery.data[tIdx];
      const levels = levelsQueries[tIdx]?.data ?? [];
      const trackNode: CurriculumTrackNode = {
        track,
        levels: [],
      };

      for (let lIdx = 0; lIdx < levels.length; lIdx++) {
        const level = levels[lIdx];
        const levelQueryIdx = levelIds.findIndex(
          (l) => l.levelId === level.id && l.trackId === track.id
        );
        const lessons = lessonsQueries[levelQueryIdx]?.data ?? [];

        trackNode.levels.push({
          level,
          lessons: lessons.sort((a, b) => a.sortOrder - b.sortOrder),
        });
      }

      tree.push(trackNode);
    }
  }

  return {
    tree,
    isLoading,
    isError,
  };
}

/**
 * Dashboard data for authenticated users.
 */
export function useDashboardData() {
  const { isAuthenticated } = useSession();
  const summaryQuery = useProgressSummary();
  const curriculumQuery = useCurriculumTree();

  const completedLessonIds = new Set<string>();
  if (summaryQuery.data) {
    // Extract completed lesson IDs from progress summary
    // Note: ProgressSummary doesn't include lesson IDs directly,
    // so we'd need a separate endpoint or infer from character progress
    // For now, we'll use the curriculum tree to find uncompleted lessons
  }

  const nextLesson = curriculumQuery.tree.length > 0
    ? recommendNextLesson(curriculumQuery.tree, completedLessonIds)
    : null;

  return {
    summary: summaryQuery.data,
    nextLesson,
    curriculum: curriculumQuery.tree,
    isLoading: summaryQuery.isLoading || curriculumQuery.isLoading,
    isError: summaryQuery.isError || curriculumQuery.isError,
    isAuthenticated,
  };
}

/**
 * Dashboard data for guest users (local IndexedDB stats).
 */
export function useGuestDashboardData() {
  const { records, isLoading: recordsLoading } = useGuestProgress();
  const curriculumQuery = useCurriculumTree();

  const lessonLanguageMap = buildLessonLanguageMap(curriculumQuery.tree);
  const lessonLanguage = (lessonId: string) => lessonLanguageMap.get(lessonId);

  const stats: GuestDashboardStats = computeGuestStats(records, {
    lessonLanguage,
  });

  // Find completed lesson IDs from guest records
  const completedLessonIds = new Set<string>();
  for (const record of records) {
    if (record.lessonCompleted && record.lessonId) {
      completedLessonIds.add(record.lessonId);
    }
  }

  const nextLesson = curriculumQuery.tree.length > 0
    ? recommendNextLesson(curriculumQuery.tree, completedLessonIds)
    : null;

  const lessonTotals = countLessonsByLanguage(curriculumQuery.tree);

  // Update stats with total lesson counts
  stats.japanese.totalLessons = lessonTotals.ja;
  stats.chinese.totalLessons = lessonTotals.zh;

  return {
    stats,
    nextLesson,
    curriculum: curriculumQuery.tree,
    isLoading: recordsLoading || curriculumQuery.isLoading,
    isError: curriculumQuery.isError,
  };
}
