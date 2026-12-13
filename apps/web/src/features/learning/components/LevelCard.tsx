/**
 * Level card for the track page (PRD 10.3).
 * Shows level code, name, description and lesson count placeholder.
 */

import Link from "next/link";
import type { LevelSummary } from "@kanjihanzi/shared";
import { cn } from "@/lib/utils";
import { languageToPathSegment } from "../api/queries";
import type { LanguageCode } from "@kanjihanzi/shared";

interface LevelCardProps {
  level: LevelSummary;
  language: LanguageCode;
  lessonCount?: number;
  completedLessonCount?: number;
  index: number;
}

export function LevelCard({
  level,
  language,
  lessonCount,
  completedLessonCount = 0,
  index,
}: LevelCardProps) {
  const langSegment = languageToPathSegment(language);
  const levelCode = level.code.toLowerCase();
  const href = `/learn/${langSegment}/${levelCode}`;
  const progress =
    lessonCount && lessonCount > 0
      ? Math.round((completedLessonCount / lessonCount) * 100)
      : 0;
  const hasProgress = completedLessonCount > 0;

  return (
    <Link
      href={href}
      className={cn(
        "group relative flex flex-col rounded-xl border border-border bg-card p-5",
        "shadow-sm transition-all duration-200",
        "hover:border-primary/40 hover:shadow-md",
        "focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2",
      )}
    >
      <div className="flex items-start gap-4">
        <div
          className={cn(
            "flex h-10 w-10 shrink-0 items-center justify-center rounded-lg text-sm font-bold",
            hasProgress
              ? "bg-primary/10 text-primary"
              : "bg-muted text-muted-foreground",
          )}
          aria-hidden="true"
        >
          {String(index + 1).padStart(2, "0")}
        </div>
        <div className="min-w-0 flex-1">
          <div className="flex items-baseline gap-2">
            <span className="text-xs font-semibold uppercase tracking-wider text-primary">
              {level.code}
            </span>
            {hasProgress && lessonCount ? (
              <span className="text-xs text-muted-foreground">
                {completedLessonCount}/{lessonCount} lessons
              </span>
            ) : null}
          </div>
          <h3 className="mt-1 text-base font-semibold tracking-tight">
            {level.name}
          </h3>
          {level.description && (
            <p className="mt-1 text-sm text-muted-foreground line-clamp-2">
              {level.description}
            </p>
          )}
        </div>
      </div>

      {hasProgress && lessonCount ? (
        <div className="mt-4">
          <div className="h-1.5 w-full overflow-hidden rounded-full bg-muted">
            <div
              className="h-full rounded-full bg-primary transition-all duration-500"
              style={{ width: `${progress}%` }}
              role="progressbar"
              aria-valuenow={progress}
              aria-valuemin={0}
              aria-valuemax={100}
              aria-label={`${progress}% complete`}
            />
          </div>
        </div>
      ) : null}
    </Link>
  );
}
