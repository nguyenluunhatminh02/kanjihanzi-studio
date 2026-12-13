/**
 * Level learning path page (PRD 10.3, E02-04).
 * Shows lessons for a specific level, grouped by unit, with completion checkmarks.
 *
 * Route: /learn/[lang]/[level]
 * - [lang]: "japanese" | "chinese" (or "ja" | "zh")
 * - [level]: level code, e.g. "n5", "beginner"
 */

"use client";

import { use, useMemo } from "react";
import {
  parseLanguageParam,
  languageDisplayName,
  useTrackByLanguage,
  useLevels,
  useLessons,
  findLevelByCode,
} from "@/features/learning/api/queries";
import { LessonListContainer } from "@/features/learning/components/LessonList";
import { LearningBreadcrumb } from "@/features/learning/components/LearningBreadcrumb";
import {
  LearningPageError,
  LearningPageLoading,
} from "@/features/learning/components/StateViews";
import { useLessonCompletions } from "@/lib/api/hooks/useProgress";

interface LevelPageProps {
  params: Promise<{ lang: string; level: string }>;
}

export default function LevelPage({ params }: LevelPageProps) {
  const { lang, level: levelCode } = use(params);

  const language = parseLanguageParam(lang);

  const {
    data: track,
    isLoading: trackLoading,
    isError: trackError,
    refetch: refetchTrack,
  } = useTrackByLanguage(language ?? "ja");

  const { data: levels, isLoading: levelsLoading } = useLevels(track?.id);

  const resolvedLevel = useMemo(() => {
    if (!levels || !levelCode) return null;
    return findLevelByCode(levels, levelCode);
  }, [levels, levelCode]);

  const { data: lessons, isLoading: lessonsLoading, isError: lessonsError, refetch: refetchLessons } =
    useLessons(resolvedLevel?.id ?? null);

  const { data: completions } = useLessonCompletions();
  const completedIds = useMemo(() => {
    const ids = new Set<string>();
    if (completions) {
      for (const c of completions) {
        if (c.completed) ids.add(c.lessonId);
      }
    }
    return ids;
  }, [completions]);

  // Invalid language param
  if (!language) {
    return (
      <div className="container mx-auto px-4 py-8 md:py-12">
        <LearningPageError
          title="Invalid language"
          message={`"${lang}" is not a recognized language. Use "japanese" or "chinese".`}
        />
      </div>
    );
  }

  const isLoading = trackLoading || levelsLoading || lessonsLoading;
  const langName = languageDisplayName(language);

  return (
    <div className="container mx-auto px-4 py-8 md:py-12">
      <LearningBreadcrumb
        items={[
          { label: "Learn", href: "/learn" },
          { label: langName, href: `/learn/${lang.toLowerCase()}` },
          { label: resolvedLevel?.name ?? levelCode.toUpperCase() },
        ]}
      />

      <header className="mb-8">
        <p className="text-xs font-semibold uppercase tracking-[0.2em] text-primary">
          {langName}
        </p>
        <h1 className="mt-1 text-3xl font-bold tracking-tight md:text-4xl">
          {resolvedLevel?.name ?? levelCode.toUpperCase()}
        </h1>
        {resolvedLevel?.description && (
          <p className="mt-2 max-w-2xl text-muted-foreground">
            {resolvedLevel.description}
          </p>
        )}
      </header>

      {isLoading && <LearningPageLoading label="Loading lessons" />}

      {!isLoading && trackError && (
        <LearningPageError
          title="Could not load track"
          message="The learning track could not be loaded."
          onRetry={() => refetchTrack()}
        />
      )}

      {!isLoading && !trackError && levels && !resolvedLevel && (
        <LearningPageError
          title="Level not found"
          message={`The level "${levelCode}" does not exist in this track.`}
        />
      )}

      {resolvedLevel && (
        <LessonListContainer
          lessons={lessons}
          completedLessonIds={completedIds}
          isLoading={lessonsLoading}
          isError={lessonsError}
          onRetry={() => refetchLessons()}
        />
      )}
    </div>
  );
}
