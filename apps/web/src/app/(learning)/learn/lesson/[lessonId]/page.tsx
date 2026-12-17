/**
 * Lesson detail page (PRD 10.3, 10.4, E02-05).
 * Shows lesson metadata and the character sequence grid.
 *
 * Route: /learn/lesson/[lessonId]
 */

'use client';

import { use } from 'react';
import Link from 'next/link';
import { Button } from '@/components/ui/button';
import { useCompleteLesson } from '@/lib/api/hooks/useLearning';
import { useLessonCompletions } from '@/lib/api/hooks/useProgress';
import { useMe } from '@/lib/api/hooks/useAuth';
import { useLessonDetail } from '@/features/learning/api/queries';
import { CharacterSequenceGridContainer } from '@/features/learning/components/CharacterSequenceGrid';
import { LearningBreadcrumb } from '@/features/learning/components/LearningBreadcrumb';
import { LearningPageError, LearningPageLoading } from '@/features/learning/components/StateViews';

interface LessonPageProps {
  params: Promise<{ lessonId: string }>;
}

export default function LessonDetailPage({ params }: LessonPageProps) {
  const { lessonId } = use(params);

  const { data: lesson, isLoading, isError, error, refetch } = useLessonDetail(lessonId);
  const { data: me } = useMe();
  const { data: completions } = useLessonCompletions();
  const completeLesson = useCompleteLesson();

  const isCompleted = Boolean(
    completions?.some((c) => c.lessonId === lessonId),
  );
  const canComplete = Boolean(me) && Boolean(lesson) && !isCompleted;

  return (
    <div className="container mx-auto px-4 py-8 md:py-12">
      <LearningBreadcrumb
        items={[{ label: 'Learn', href: '/learn' }, { label: lesson?.title ?? 'Lesson' }]}
      />

      {isLoading && <LearningPageLoading label="Loading lesson" />}

      {isError && (
        <LearningPageError
          title="Could not load lesson"
          message={error instanceof Error ? error.message : 'The lesson could not be loaded.'}
          onRetry={() => refetch()}
        />
      )}

      {lesson && (
        <>
          <header className="mb-8">
            <h1 className="text-3xl font-bold tracking-tight md:text-4xl">{lesson.title}</h1>
            {lesson.description && (
              <p className="mt-2 max-w-2xl text-muted-foreground">{lesson.description}</p>
            )}
            <div className="mt-4 flex flex-wrap items-center gap-3">
              {lesson.estimatedMinutes ? (
                <span className="inline-flex items-center gap-1.5 rounded-full bg-muted px-3 py-1 text-xs font-medium text-muted-foreground">
                  <svg
                    width="12"
                    height="12"
                    viewBox="0 0 24 24"
                    fill="none"
                    stroke="currentColor"
                    strokeWidth="2"
                    strokeLinecap="round"
                    strokeLinejoin="round"
                    aria-hidden="true"
                  >
                    <circle cx="12" cy="12" r="10" />
                    <polyline points="12 6 12 12 16 14" />
                  </svg>
                  {lesson.estimatedMinutes} min
                </span>
              ) : null}
              <span className="inline-flex items-center gap-1.5 rounded-full bg-muted px-3 py-1 text-xs font-medium text-muted-foreground">
                {lesson.characters.length} character
                {lesson.characters.length === 1 ? '' : 's'}
              </span>
              <Link href="/practice">
                <Button size="sm">Start Practice</Button>
              </Link>
              {isCompleted ? (
                <span
                  className="inline-flex items-center gap-1.5 rounded-full bg-muted px-3 py-1 text-xs font-medium text-muted-foreground"
                  data-testid="lesson-completed-badge"
                >
                  Completed
                </span>
              ) : canComplete ? (
                <Button
                  size="sm"
                  variant="outline"
                  disabled={completeLesson.isPending}
                  onClick={() => completeLesson.mutate(lessonId)}
                  data-testid="complete-lesson-button"
                >
                  {completeLesson.isPending ? 'Completing…' : 'Complete lesson'}
                </Button>
              ) : null}
              {completeLesson.isError ? (
                <p className="w-full text-sm text-destructive" role="alert">
                  {completeLesson.error instanceof Error
                    ? completeLesson.error.message
                    : 'Could not mark the lesson complete.'}
                </p>
              ) : null}
            </div>
          </header>

          <section aria-label="Characters in this lesson">
            <h2 className="mb-4 text-lg font-semibold tracking-tight">Character Sequence</h2>
            <CharacterSequenceGridContainer
              characters={lesson.characters}
              isLoading={false}
              isError={false}
            />
          </section>
        </>
      )}
    </div>
  );
}
