/**
 * Lesson list grouped by unit headings (PRD 10.3).
 * Shows completion checkmarks, estimated time, and character count.
 */

import Link from "next/link";
import type { LessonSummary } from "@kanjihanzi/shared";
import { cn } from "@/lib/utils";
import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import {
  groupLessonsByUnit,
  parseLessonTitle,
  type LessonUnitGroup,
} from "../api/queries";

interface LessonListProps {
  lessons: LessonSummary[];
  completedLessonIds: Set<string>;
}

interface LessonListContainerProps {
  lessons: LessonSummary[] | undefined;
  completedLessonIds: Set<string>;
  isLoading: boolean;
  isError: boolean;
  errorMessage?: string;
  onRetry?: () => void;
}

export function LessonListContainer({
  lessons,
  completedLessonIds,
  isLoading,
  isError,
  errorMessage,
  onRetry,
}: LessonListContainerProps) {
  if (isLoading) {
    return (
      <div className="space-y-6" aria-busy="true" aria-label="Loading lessons">
        {Array.from({ length: 3 }, (_, i) => (
          <div key={i} className="space-y-3">
            <Skeleton className="h-5 w-40" />
            {Array.from({ length: 2 }, (_, j) => (
              <Skeleton key={j} className="h-16 w-full rounded-lg" />
            ))}
          </div>
        ))}
      </div>
    );
  }

  if (isError) {
    return (
      <div
        className="rounded-xl border border-destructive/30 bg-destructive/5 px-4 py-10 text-center"
        role="alert"
      >
        <p className="font-medium text-destructive">Could not load lessons.</p>
        <p className="mt-1 text-sm text-muted-foreground">
          {errorMessage ?? "Check your connection and try again."}
        </p>
        {onRetry && (
          <Button variant="outline" className="mt-4" onClick={onRetry}>
            Retry
          </Button>
        )}
      </div>
    );
  }

  if (!lessons || lessons.length === 0) {
    return (
      <div className="rounded-xl border border-border bg-muted/40 px-4 py-12 text-center">
        <p className="font-medium">No lessons available yet.</p>
        <p className="mt-1 text-sm text-muted-foreground">
          Lessons for this level are being prepared.
        </p>
      </div>
    );
  }

  return <LessonList lessons={lessons} completedLessonIds={completedLessonIds} />;
}

function LessonList({ lessons, completedLessonIds }: LessonListProps) {
  const groups = groupLessonsByUnit(lessons);

  return (
    <div className="space-y-8">
      {groups.map((group) => (
        <LessonUnitGroupView
          key={group.unitTitle}
          group={group}
          completedLessonIds={completedLessonIds}
        />
      ))}
    </div>
  );
}

function LessonUnitGroupView({
  group,
  completedLessonIds,
}: {
  group: LessonUnitGroup;
  completedLessonIds: Set<string>;
}) {
  return (
    <section aria-labelledby={slugify(group.unitTitle)}>
      <h3
        id={slugify(group.unitTitle)}
        className="mb-3 text-xs font-semibold uppercase tracking-[0.15em] text-muted-foreground"
      >
        {group.unitTitle}
      </h3>
      <div className="space-y-2">
        {group.lessons.map((lesson) => (
          <LessonRow
            key={lesson.id}
            lesson={lesson}
            isCompleted={completedLessonIds.has(lesson.id)}
          />
        ))}
      </div>
    </section>
  );
}

interface LessonRowProps {
  lesson: LessonSummary;
  isCompleted: boolean;
}

function LessonRow({ lesson, isCompleted }: LessonRowProps) {
  const parsed = parseLessonTitle(lesson.title);
  const displayTitle = parsed?.lesson ?? lesson.title;
  const characterHint = extractCharacterHint(lesson.title);

  return (
    <Link
      href={`/learn/lesson/${lesson.id}`}
      className={cn(
        "group flex items-center gap-4 rounded-lg border border-border bg-card px-4 py-3",
        "transition-all duration-150",
        "hover:border-primary/30 hover:bg-accent/50",
        "focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring",
      )}
    >
      {/* Completion indicator */}
      <div
        className={cn(
          "flex h-7 w-7 shrink-0 items-center justify-center rounded-full border-2 transition-colors",
          isCompleted
            ? "border-emerald-500 bg-emerald-500 text-white"
            : "border-muted-foreground/30 text-transparent group-hover:border-primary/50",
        )}
        aria-hidden="true"
      >
        {isCompleted && (
          <svg
            width="14"
            height="14"
            viewBox="0 0 24 24"
            fill="none"
            stroke="currentColor"
            strokeWidth="3"
            strokeLinecap="round"
            strokeLinejoin="round"
          >
            <polyline points="20 6 9 17 4 12" />
          </svg>
        )}
      </div>

      {/* Title and metadata */}
      <div className="min-w-0 flex-1">
        <p className="text-sm font-medium tracking-tight">{displayTitle}</p>
        <div className="mt-0.5 flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-muted-foreground">
          {lesson.estimatedMinutes ? (
            <span>{lesson.estimatedMinutes} min</span>
          ) : null}
          {characterHint ? (
            <span className="font-medium text-foreground/70">
              {characterHint}
            </span>
          ) : null}
        </div>
      </div>

      {/* Arrow */}
      <svg
        width="16"
        height="16"
        viewBox="0 0 24 24"
        fill="none"
        stroke="currentColor"
        strokeWidth="2"
        strokeLinecap="round"
        strokeLinejoin="round"
        className="shrink-0 text-muted-foreground/50 transition-transform group-hover:translate-x-0.5 group-hover:text-foreground"
        aria-hidden="true"
      >
        <polyline points="9 18 15 12 9 6" />
      </svg>
    </Link>
  );
}

/**
 * Extract character glyphs from a lesson title hint.
 * Seed titles embed glyphs like "Lesson 01 - 一 二 三 四 五".
 */
function extractCharacterHint(title: string): string | null {
  const match = title.match(/Lesson \d+ - (.+)$/);
  if (!match) return null;
  const suffix = match[1];
  // If the suffix contains CJK characters, show them as a preview
  const cjk = suffix.match(/[一-鿿぀-ゟ゠-ヿ]/g);
  if (cjk && cjk.length > 0) {
    return cjk.join(" ");
  }
  return null;
}

function slugify(text: string): string {
  return text.toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "");
}
