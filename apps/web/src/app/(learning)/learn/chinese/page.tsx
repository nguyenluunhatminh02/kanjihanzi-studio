/**
 * Chinese track page — shows all levels from Beginner to Advanced (PRD 10.3, E02-03).
 * Resolves the Chinese track, fetches its levels, and renders level cards.
 */

"use client";

import { useTrackByLanguage, useLevels } from "@/features/learning/api/queries";
import { LevelCard } from "@/features/learning/components/LevelCard";
import { LearningBreadcrumb } from "@/features/learning/components/LearningBreadcrumb";
import {
  LearningPageError,
  LearningPageLoading,
} from "@/features/learning/components/StateViews";

export default function ChineseTrackPage() {
  const {
    data: track,
    isLoading: trackLoading,
    isError: trackError,
    refetch: refetchTrack,
  } = useTrackByLanguage("zh");

  const { data: levels, isLoading: levelsLoading } = useLevels(track?.id);

  const isLoading = trackLoading || levelsLoading;
  const isError = trackError;

  return (
    <div className="container mx-auto px-4 py-8 md:py-12">
      <LearningBreadcrumb
        items={[
          { label: "Learn", href: "/learn" },
          { label: "Chinese" },
        ]}
      />

      <header className="mb-8">
        <p className="text-xs font-semibold uppercase tracking-[0.2em] text-primary">
          Chinese
        </p>
        <h1 className="mt-1 text-3xl font-bold tracking-tight md:text-4xl">
          Chinese Hanzi — General
        </h1>
        <p className="mt-2 max-w-2xl text-muted-foreground">
          Simplified and Traditional Hanzi from Beginner to Advanced. Select a
          level to see its lessons and characters.
        </p>
      </header>

      {isLoading && <LearningPageLoading label="Loading Chinese levels" />}

      {isError && (
        <LearningPageError
          title="Could not load Chinese track"
          message="The learning track could not be loaded. Please try again."
          onRetry={() => refetchTrack()}
        />
      )}

      {track && levels && levels.length === 0 && (
        <LearningPageError
          title="No levels available"
          message="Levels for this track are being prepared."
        />
      )}

      {levels && levels.length > 0 && (
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {levels.map((level, index) => (
            <LevelCard
              key={level.id}
              level={level}
              language="zh"
              index={index}
            />
          ))}
        </div>
      )}
    </div>
  );
}
