'use client';

import { useEffect, useState } from 'react';
import Link from 'next/link';
import type { ContentStatus } from '@kanjihanzi/shared';
import { useAdminLessons } from '@/lib/api/hooks/useAdmin';
import { useTracks, useLevels } from '@/lib/api/hooks/useLearning';
import {
  Badge,
  Button,
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
  Input,
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
  Skeleton,
} from '@/components/ui';
import { statusBadgeVariant } from '@/features/admin/labels';

const STATUS_OPTIONS: Array<{ value: ContentStatus | 'ALL'; label: string }> = [
  { value: 'ALL', label: 'All statuses' },
  { value: 'DRAFT', label: 'Draft' },
  { value: 'PUBLISHED', label: 'Published' },
  { value: 'ARCHIVED', label: 'Archived' },
];

interface CurriculumTreeProps {
  selectedLevelId: string | null;
  onSelectLevel: (levelId: string | null) => void;
}

/**
 * Track → level expandable tree (FR-003).
 * Selecting a level filters the lesson list; selecting again clears the filter.
 */
export function CurriculumTree({
  selectedLevelId,
  onSelectLevel,
}: CurriculumTreeProps) {
  const { data: tracks, isLoading } = useTracks();
  const [expandedTracks, setExpandedTracks] = useState<Set<string>>(new Set());

  function toggleTrack(trackId: string) {
    setExpandedTracks((prev) => {
      const next = new Set(prev);
      if (next.has(trackId)) next.delete(trackId);
      else next.add(trackId);
      return next;
    });
  }

  if (isLoading) {
    return (
      <Card aria-busy="true" aria-label="Loading curriculum tree">
        <CardHeader>
          <CardTitle className="text-base">Curriculum</CardTitle>
        </CardHeader>
        <CardContent className="space-y-2">
          {Array.from({ length: 3 }).map((_, i) => (
            <Skeleton key={i} className="h-8 w-full" />
          ))}
        </CardContent>
      </Card>
    );
  }

  return (
    <Card>
      <CardHeader>
        <CardTitle className="text-base">Curriculum</CardTitle>
        <CardDescription>
          Tracks → levels. Select a level to filter lessons.
        </CardDescription>
      </CardHeader>
      <CardContent className="space-y-1">
        {selectedLevelId ? (
          <Button
            type="button"
            variant="ghost"
            size="sm"
            className="mb-2 w-full justify-start"
            onClick={() => onSelectLevel(null)}
          >
            ← Show all levels
          </Button>
        ) : null}
        {(tracks ?? []).map((track) => (
          <div key={track.id} className="space-y-1">
            <button
              type="button"
              onClick={() => toggleTrack(track.id)}
              aria-expanded={expandedTracks.has(track.id)}
              className="flex w-full items-center justify-between rounded-md px-2 py-1.5 text-left text-sm font-medium transition-colors hover:bg-accent"
            >
              <span className="truncate">
                {expandedTracks.has(track.id) ? '▾' : '▸'} {track.name}
              </span>
              <Badge variant="outline" className="ml-2 text-[10px]">
                {track.language}
              </Badge>
            </button>
            {expandedTracks.has(track.id) ? (
              <TrackLevels
                trackId={track.id}
                selectedLevelId={selectedLevelId}
                onSelectLevel={onSelectLevel}
              />
            ) : null}
          </div>
        ))}
        {(tracks ?? []).length === 0 ? (
          <p className="text-sm text-muted-foreground">No tracks found.</p>
        ) : null}
      </CardContent>
    </Card>
  );
}

function TrackLevels({
  trackId,
  selectedLevelId,
  onSelectLevel,
}: {
  trackId: string;
  selectedLevelId: string | null;
  onSelectLevel: (levelId: string | null) => void;
}) {
  const { data: levels, isLoading } = useLevels(trackId);

  if (isLoading) {
    return (
      <div className="ml-4 space-y-1">
        <Skeleton className="h-6 w-3/4" />
        <Skeleton className="h-6 w-2/3" />
      </div>
    );
  }

  return (
    <ul className="ml-4 space-y-0.5 border-l border-border pl-2">
      {(levels ?? []).map((level) => {
        const active = selectedLevelId === level.id;
        return (
          <li key={level.id}>
            <button
              type="button"
              onClick={() => onSelectLevel(active ? null : level.id)}
              aria-current={active ? 'true' : undefined}
              className={`w-full rounded-md px-2 py-1.5 text-left text-sm transition-colors ${
                active
                  ? 'bg-primary/10 font-medium text-primary'
                  : 'text-muted-foreground hover:bg-accent hover:text-accent-foreground'
              }`}
            >
              <span className="font-medium">{level.code}</span>{' '}
              <span className="truncate">{level.name}</span>
            </button>
          </li>
        );
      })}
      {(levels ?? []).length === 0 ? (
        <li className="px-2 py-1 text-xs text-muted-foreground">
          No levels
        </li>
      ) : null}
    </ul>
  );
}

/**
 * Admin lesson list with curriculum tree and status filters
 * (FR-006, FR-046, E09-03).
 */
export function LessonsAdminPage() {
  const [selectedLevelId, setSelectedLevelId] = useState<string | null>(null);
  const [searchInput, setSearchInput] = useState('');
  const [q, setQ] = useState('');
  const [status, setStatus] = useState<ContentStatus | 'ALL'>('ALL');
  const [limit, setLimit] = useState(20);

  useEffect(() => {
    const timer = setTimeout(() => setQ(searchInput.trim()), 300);
    return () => clearTimeout(timer);
  }, [searchInput]);

  const { data, isLoading, isError, error } = useAdminLessons({
    levelId: selectedLevelId ?? undefined,
    q: q || undefined,
    status: status === 'ALL' ? undefined : status,
    limit,
  });

  const lessons = data ?? [];

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="text-2xl font-bold tracking-tight">Lessons</h2>
          <p className="text-muted-foreground">
            Manage curriculum levels, lesson CRUD and ordered character
            assignments (FR-006, FR-046).
          </p>
        </div>
        <Link
          href={
            selectedLevelId
              ? `/admin/lessons/new?levelId=${selectedLevelId}`
              : '/admin/lessons/new'
          }
          className="inline-flex h-9 items-center justify-center gap-2 whitespace-nowrap rounded-md bg-primary px-3 text-sm font-medium text-primary-foreground shadow-sm transition-colors hover:bg-primary/90"
        >
          New lesson
        </Link>
      </div>

      <div className="grid gap-6 lg:grid-cols-[280px_1fr]">
        <CurriculumTree
          selectedLevelId={selectedLevelId}
          onSelectLevel={setSelectedLevelId}
        />

        <div className="space-y-4">
          <Card>
            <CardHeader>
              <CardTitle className="text-base">Filter</CardTitle>
            </CardHeader>
            <CardContent>
              <div className="grid gap-3 sm:grid-cols-2">
                <div className="space-y-1.5">
                  <label
                    htmlFor="lesson-search"
                    className="text-sm font-medium leading-none"
                  >
                    Search
                  </label>
                  <Input
                    id="lesson-search"
                    value={searchInput}
                    onChange={(e) => setSearchInput(e.target.value)}
                    placeholder="Title or description…"
                    autoComplete="off"
                  />
                </div>
                <div className="space-y-1.5">
                  <label
                    htmlFor="lesson-status-filter"
                    className="text-sm font-medium leading-none"
                  >
                    Status
                  </label>
                  <Select
                    value={status}
                    onValueChange={(v) => setStatus(v as ContentStatus | 'ALL')}
                  >
                    <SelectTrigger id="lesson-status-filter">
                      <SelectValue />
                    </SelectTrigger>
                    <SelectContent>
                      {STATUS_OPTIONS.map((opt) => (
                        <SelectItem key={opt.value} value={opt.value}>
                          {opt.label}
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                </div>
              </div>
            </CardContent>
          </Card>

          <Card>
            <CardHeader>
              <CardTitle className="text-base">Lessons</CardTitle>
              <CardDescription>
                {isLoading
                  ? 'Loading…'
                  : isError
                    ? 'Failed to load lessons'
                    : `${lessons.length} lesson${lessons.length === 1 ? '' : 's'}${selectedLevelId ? ' in selected level' : ''}`}
              </CardDescription>
            </CardHeader>
            <CardContent>
              {isLoading ? (
                <div
                  className="space-y-2"
                  aria-busy="true"
                  aria-label="Loading lessons"
                >
                  {Array.from({ length: 4 }).map((_, i) => (
                    <Skeleton key={i} className="h-12 w-full" />
                  ))}
                </div>
              ) : isError ? (
                <div
                  role="alert"
                  className="rounded-md border border-destructive/40 bg-destructive/10 px-4 py-3 text-sm text-destructive"
                >
                  <p className="font-medium">Could not load lessons</p>
                  <p className="mt-1">
                    {error instanceof Error ? error.message : 'Unknown error'}.
                    The GET /admin/lessons endpoint may not be implemented yet.
                  </p>
                </div>
              ) : lessons.length === 0 ? (
                <p className="text-sm text-muted-foreground">
                  No lessons match the current filters.
                </p>
              ) : (
                <div className="overflow-x-auto">
                  <table className="w-full text-sm">
                    <thead>
                      <tr className="border-b text-left text-muted-foreground">
                        <th className="py-2 pr-3 font-medium">Title</th>
                        <th className="py-2 pr-3 font-medium">Level</th>
                        <th className="py-2 pr-3 font-medium">Order</th>
                        <th className="py-2 pr-3 font-medium">Characters</th>
                        <th className="py-2 pr-3 font-medium">Minutes</th>
                        <th className="py-2 pr-3 font-medium">Status</th>
                        <th className="py-2 font-medium">
                          <span className="sr-only">Actions</span>
                        </th>
                      </tr>
                    </thead>
                    <tbody>
                      {lessons.map((lesson) => (
                        <tr
                          key={lesson.id}
                          className="border-b border-border/50 last:border-0"
                        >
                          <td className="py-2.5 pr-3">
                            <p className="font-medium">{lesson.title}</p>
                            {lesson.description ? (
                              <p className="max-w-[16rem] truncate text-xs text-muted-foreground">
                                {lesson.description}
                              </p>
                            ) : null}
                          </td>
                          <td className="py-2.5 pr-3 text-muted-foreground">
                            {lesson.levelName ?? lesson.levelId}
                          </td>
                          <td className="py-2.5 pr-3">{lesson.sortOrder}</td>
                          <td className="py-2.5 pr-3">
                            {lesson.characterCount}
                          </td>
                          <td className="py-2.5 pr-3 text-muted-foreground">
                            {lesson.estimatedMinutes ?? '—'}
                          </td>
                          <td className="py-2.5 pr-3">
                            <Badge variant={statusBadgeVariant(lesson.status)}>
                              {lesson.status}
                            </Badge>
                          </td>
                          <td className="py-2.5 text-right">
                            <Link
                              href={`/admin/lessons/${lesson.id}`}
                              className="text-sm font-medium text-primary hover:underline"
                            >
                              Edit
                            </Link>
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}
              {!isLoading && !isError && lessons.length >= limit ? (
                <div className="mt-4 flex justify-center">
                  <Button
                    type="button"
                    variant="outline"
                    size="sm"
                    onClick={() => setLimit((n) => n + 20)}
                  >
                    Load more ({lessons.length} shown)
                  </Button>
                </div>
              ) : null}
            </CardContent>
          </Card>
        </div>
      </div>
    </div>
  );
}
