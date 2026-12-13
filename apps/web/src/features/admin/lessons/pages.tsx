'use client';

import Link from 'next/link';
import { useParams, useSearchParams } from 'next/navigation';
import { Skeleton } from '@/components/ui';
import { useAdminLesson } from '@/lib/api/hooks/useAdmin';
import { LessonForm } from './LessonForm';

/** Client page body for /admin/lessons/new (optional ?levelId=). */
export function LessonCreatePage() {
  const searchParams = useSearchParams();
  const defaultLevelId = searchParams.get('levelId') ?? undefined;

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="text-2xl font-bold tracking-tight">New lesson</h2>
          <p className="text-muted-foreground">
            Create a lesson under a curriculum level and assign characters in
            order.
          </p>
        </div>
        <Link
          href="/admin/lessons"
          className="text-sm text-muted-foreground hover:text-foreground"
        >
          ← Back to lessons
        </Link>
      </div>
      <LessonForm defaultLevelId={defaultLevelId} />
    </div>
  );
}

/** Client page body for /admin/lessons/[id]. */
export function LessonEditPage() {
  const params = useParams<{ id: string }>();
  const id = params.id;
  const { data, isLoading, isError, error } = useAdminLesson(id);

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="text-2xl font-bold tracking-tight">
            {isLoading
              ? 'Loading lesson…'
              : data
                ? `Edit ${data.title}`
                : 'Edit lesson'}
          </h2>
          <p className="text-muted-foreground">
            Update lesson metadata, publish state and ordered character
            assignments.
          </p>
        </div>
        <Link
          href="/admin/lessons"
          className="text-sm text-muted-foreground hover:text-foreground"
        >
          ← Back to lessons
        </Link>
      </div>

      {isLoading ? (
        <div className="space-y-4" aria-busy="true" aria-label="Loading lesson">
          <Skeleton className="h-48 w-full" />
          <Skeleton className="h-64 w-full" />
        </div>
      ) : isError || !data ? (
        <div
          role="alert"
          className="rounded-md border border-destructive/40 bg-destructive/10 px-4 py-3 text-sm text-destructive"
        >
          <p className="font-medium">Could not load lesson</p>
          <p className="mt-1">
            {error instanceof Error ? error.message : 'Unknown error'}. The GET
            /admin/lessons/:id endpoint may not be implemented yet.
          </p>
        </div>
      ) : (
        <LessonForm lesson={data} />
      )}
    </div>
  );
}
