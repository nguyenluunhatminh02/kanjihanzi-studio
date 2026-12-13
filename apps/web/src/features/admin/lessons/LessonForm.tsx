'use client';

import { useEffect, useMemo, useState, type FormEvent } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import type {
  AdminLessonCharacterLink,
  ContentStatus,
  LevelSummary,
} from '@kanjihanzi/shared';
import { createLessonFormSchema } from '@kanjihanzi/shared';
import {
  useCreateLesson,
  useUpdateLesson,
} from '@/lib/api/hooks/useAdmin';
import { useTracks, useLevels } from '@/lib/api/hooks/useLearning';
import { useCharacters } from '@/lib/api/hooks/useCharacters';
import {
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
  Textarea,
} from '@/components/ui';
import {
  extractFieldErrors,
  flattenZodErrors,
  FormErrorBanner,
  FormField,
  FormSuccessBanner,
} from '@/features/admin/forms';
import { statusBadgeVariant } from '@/features/admin/labels';
import { Badge } from '@/components/ui/badge';

/** Form state for the lesson editor (before Zod coercion). */
export interface LessonFormState {
  levelId: string;
  title: string;
  description: string;
  sortOrder: string;
  estimatedMinutes: string;
  status: ContentStatus;
}

function createEmptyState(levelId?: string): LessonFormState {
  return {
    levelId: levelId ?? '',
    title: '',
    description: '',
    sortOrder: '0',
    estimatedMinutes: '',
    status: 'DRAFT',
  };
}

function stateFromLesson(lesson: {
  levelId: string;
  title: string;
  description?: string;
  sortOrder: number;
  estimatedMinutes?: number;
  status: ContentStatus;
}): LessonFormState {
  return {
    levelId: lesson.levelId,
    title: lesson.title,
    description: lesson.description ?? '',
    sortOrder: String(lesson.sortOrder),
    estimatedMinutes:
      lesson.estimatedMinutes != null ? String(lesson.estimatedMinutes) : '',
    status: lesson.status,
  };
}

interface LessonFormProps {
  /** When present the form edits this lesson; otherwise it creates one. */
  lesson?: {
    id: string;
    levelId: string;
    title: string;
    description?: string;
    sortOrder: number;
    estimatedMinutes?: number;
    status: ContentStatus;
    characters?: AdminLessonCharacterLink[];
  };
  /** Pre-select a level when creating (from the curriculum tree). */
  defaultLevelId?: string;
}

/**
 * Lesson create/edit form (FR-006, FR-046, E09-03).
 * Character assignment lives in CharacterAssignmentEditor below the form.
 */
export function LessonForm({ lesson, defaultLevelId }: LessonFormProps) {
  const router = useRouter();
  const isEdit = lesson != null;

  const [values, setValues] = useState<LessonFormState>(() =>
    lesson
      ? stateFromLesson(lesson)
      : createEmptyState(defaultLevelId),
  );
  const [fieldErrors, setFieldErrors] = useState<Record<string, string>>({});
  const [formError, setFormError] = useState<string | undefined>(undefined);
  const [successMessage, setSuccessMessage] = useState<string | undefined>(
    undefined,
  );

  const createMutation = useCreateLesson();
  const updateMutation = useUpdateLesson(lesson?.id ?? '');
  const mutation = isEdit ? updateMutation : createMutation;

  useEffect(() => {
    if (lesson) {
      setValues(stateFromLesson(lesson));
      setFieldErrors({});
      setFormError(undefined);
      setSuccessMessage(undefined);
    } else if (defaultLevelId) {
      setValues((prev) => ({ ...prev, levelId: defaultLevelId }));
    }
  }, [lesson, defaultLevelId]);

  const [assignment, setAssignment] = useState<
    AdminLessonCharacterLink[]
  >(() => lesson?.characters ?? []);

  useEffect(() => {
    if (lesson?.characters) {
      setAssignment(lesson.characters);
    }
  }, [lesson]);

  function patch<K extends keyof LessonFormState>(
    key: K,
    value: LessonFormState[K],
  ) {
    setValues((prev) => ({ ...prev, [key]: value }));
    setFieldErrors((prev) => {
      if (!(key in prev)) return prev;
      const next = { ...prev };
      delete next[key];
      return next;
    });
    setSuccessMessage(undefined);
  }

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setFieldErrors({});
    setFormError(undefined);
    setSuccessMessage(undefined);

    const parsed = createLessonFormSchema.safeParse({
      ...values,
      estimatedMinutes: values.estimatedMinutes,
    });
    if (!parsed.success) {
      setFieldErrors(flattenZodErrors(parsed.error.issues));
      return;
    }

    const payload = {
      levelId: parsed.data.levelId,
      title: parsed.data.title,
      description: parsed.data.description || undefined,
      sortOrder: parsed.data.sortOrder,
      estimatedMinutes:
        parsed.data.estimatedMinutes === '' ||
        parsed.data.estimatedMinutes == null
          ? undefined
          : Number(parsed.data.estimatedMinutes),
      status: parsed.data.status,
      characters: assignment.map((row, index) => ({
        characterId: row.characterId,
        sortOrder: index,
      })),
    };

    try {
      if (isEdit && lesson) {
        await updateMutation.mutateAsync(payload);
        setSuccessMessage('Lesson updated successfully.');
      } else {
        const result = await createMutation.mutateAsync(payload);
        const createdId = result.data?.id;
        if (createdId) {
          router.push(`/admin/lessons/${createdId}`);
          return;
        }
        setSuccessMessage('Lesson created successfully.');
        setValues(createEmptyState(defaultLevelId));
        setAssignment([]);
      }
    } catch (error) {
      const errors = extractFieldErrors(error);
      const { _: formLevel, ...rest } = errors;
      if (Object.keys(rest).length > 0) {
        setFieldErrors(rest);
      }
      setFormError(formLevel ?? 'Failed to save lesson.');
    }
  }

  const submitting = mutation.isPending;

  return (
    <div className="space-y-6">
      <form onSubmit={handleSubmit} noValidate className="space-y-6">
        <FormErrorBanner message={formError} />
        <FormSuccessBanner message={successMessage} />

        <Card>
          <CardHeader>
            <CardTitle className="text-base">Lesson details</CardTitle>
            <CardDescription>
              A lesson belongs to a level and holds an ordered set of characters
              (FR-003–FR-006).
            </CardDescription>
          </CardHeader>
          <CardContent className="grid gap-4 sm:grid-cols-2">
            <FormField
              label="Title"
              htmlFor="lesson-title"
              required
              error={fieldErrors.title}
              className="sm:col-span-2"
            >
              <Input
                id="lesson-title"
                value={values.title}
                onChange={(e) => patch('title', e.target.value)}
                aria-invalid={!!fieldErrors.title}
                aria-describedby={fieldErrors.title ? 'lesson-title-error' : undefined}
                maxLength={200}
                autoComplete="off"
              />
            </FormField>

            <FormField
              label="Level"
              htmlFor="lesson-level"
              required
              error={fieldErrors.levelId}
              className="sm:col-span-2"
              hint="Pick the curriculum level that owns this lesson"
            >
              <LevelSelect
                value={values.levelId}
                onChange={(levelId) => patch('levelId', levelId)}
                invalid={!!fieldErrors.levelId}
              />
            </FormField>

            <FormField
              label="Sort order"
              htmlFor="lesson-sort"
              required
              error={fieldErrors.sortOrder}
              hint="Ascending order within the level"
            >
              <Input
                id="lesson-sort"
                type="number"
                inputMode="numeric"
                min={0}
                max={10000}
                value={values.sortOrder}
                onChange={(e) => patch('sortOrder', e.target.value)}
                aria-invalid={!!fieldErrors.sortOrder}
              />
            </FormField>

            <FormField
              label="Estimated minutes"
              htmlFor="lesson-minutes"
              error={fieldErrors.estimatedMinutes}
            >
              <Input
                id="lesson-minutes"
                type="number"
                inputMode="numeric"
                min={1}
                max={600}
                value={values.estimatedMinutes}
                onChange={(e) => patch('estimatedMinutes', e.target.value)}
                aria-invalid={!!fieldErrors.estimatedMinutes}
                placeholder="e.g. 15"
              />
            </FormField>

            <FormField
              label="Status"
              htmlFor="lesson-status"
              error={fieldErrors.status}
              hint="Only published lessons are visible to learners"
              className="sm:col-span-2"
            >
              <Select
                value={values.status}
                onValueChange={(v) => patch('status', v as ContentStatus)}
              >
                <SelectTrigger id="lesson-status">
                  <SelectValue placeholder="Select status" />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="DRAFT">Draft</SelectItem>
                  <SelectItem value="PUBLISHED">Published</SelectItem>
                  <SelectItem value="ARCHIVED">Archived</SelectItem>
                </SelectContent>
              </Select>
            </FormField>

            <FormField
              label="Description"
              htmlFor="lesson-description"
              error={fieldErrors.description}
              className="sm:col-span-2"
            >
              <Textarea
                id="lesson-description"
                value={values.description}
                onChange={(e) => patch('description', e.target.value)}
                aria-invalid={!!fieldErrors.description}
                rows={3}
                maxLength={2000}
              />
            </FormField>
          </CardContent>
        </Card>

        <CharacterAssignmentEditor
          rows={assignment}
          onChange={setAssignment}
          disabled={submitting}
        />

        <div className="flex flex-wrap items-center gap-3">
          <Button type="submit" loading={submitting} disabled={submitting}>
            {isEdit ? 'Save changes' : 'Create lesson'}
          </Button>
          <Link
            href="/admin/lessons"
            className="inline-flex h-10 items-center justify-center rounded-md border border-input bg-background px-4 text-sm font-medium shadow-sm transition-colors hover:bg-accent"
          >
            Cancel
          </Link>
        </div>
      </form>
    </div>
  );
}

/** Level picker fed by tracks → levels (public curriculum endpoints). */
function LevelSelect({
  value,
  onChange,
  invalid,
}: {
  value: string;
  onChange: (levelId: string) => void;
  invalid?: boolean;
}) {
  const { data: tracks, isLoading: tracksLoading } = useTracks();
  const [selectedTrackId, setSelectedTrackId] = useState<string | null>(null);

  // When a level is already chosen, resolve its track so the tree stays in sync.
  useEffect(() => {
    if (!value || selectedTrackId) return;
    const track = tracks?.find((t) =>
      // TrackSummary embeds levels as {code,name} only; match via level list below.
      t.levels.length > 0,
    );
    if (track) setSelectedTrackId(track.id);
  }, [tracks, value, selectedTrackId]);

  const { data: levels, isLoading: levelsLoading } = useLevels(
    selectedTrackId ?? '',
  );

  // Resolve which track owns the currently selected level.
  const levelOptions = useMemo(() => {
    if (!levels || !selectedTrackId) return [];
    return levels;
  }, [levels, selectedTrackId]);

  if (tracksLoading) {
    return <Skeleton className="h-10 w-full" />;
  }

  return (
    <div className="grid gap-3 sm:grid-cols-2">
      <Select
        value={selectedTrackId ?? ''}
        onValueChange={(trackId) => {
          setSelectedTrackId(trackId);
          onChange('');
        }}
      >
        <SelectTrigger
          id="lesson-track"
          aria-invalid={invalid}
          aria-label="Learning track"
        >
          <SelectValue placeholder="Select track" />
        </SelectTrigger>
        <SelectContent>
          {(tracks ?? []).map((track) => (
            <SelectItem key={track.id} value={track.id}>
              {track.name}
            </SelectItem>
          ))}
        </SelectContent>
      </Select>
      <Select
        value={value}
        onValueChange={onChange}
        disabled={!selectedTrackId || levelsLoading}
      >
        <SelectTrigger
          id="lesson-level"
          aria-invalid={invalid}
          aria-label="Level"
        >
          <SelectValue
            placeholder={
              !selectedTrackId
                ? 'Select track first'
                : levelsLoading
                  ? 'Loading levels…'
                  : 'Select level'
            }
          />
        </SelectTrigger>
        <SelectContent>
          {levelOptions.map((level) => (
            <SelectItem key={level.id} value={level.id}>
              {level.code} — {level.name}
            </SelectItem>
          ))}
        </SelectContent>
      </Select>
    </div>
  );
}

interface CharacterAssignmentEditorProps {
  rows: AdminLessonCharacterLink[];
  onChange: (rows: AdminLessonCharacterLink[]) => void;
  disabled?: boolean;
}

/**
 * Ordered character assignment with search-to-add and move controls
 * (FR-004: a lesson contains an ordered collection of characters).
 */
export function CharacterAssignmentEditor({
  rows,
  onChange,
  disabled,
}: CharacterAssignmentEditorProps) {
  const [search, setSearch] = useState('');
  const [debouncedSearch, setDebouncedSearch] = useState('');

  useEffect(() => {
    const timer = setTimeout(() => setDebouncedSearch(search.trim()), 300);
    return () => clearTimeout(timer);
  }, [search]);

  const { data: searchResults, isLoading: searchLoading } = useCharacters({
    q: debouncedSearch || undefined,
    limit: 8,
  });

  const assignedIds = useMemo(
    () => new Set(rows.map((r) => r.characterId)),
    [rows],
  );

  const candidates = (searchResults?.pages.flatMap((page) => page.data) ?? []).filter(
    (c) => !assignedIds.has(c.id),
  );

  function move(index: number, direction: -1 | 1) {
    const target = index + direction;
    if (target < 0 || target >= rows.length) return;
    const next = [...rows];
    const a = next[index];
    const b = next[target];
    if (!a || !b) return;
    next[index] = b;
    next[target] = a;
    onChange(next);
  }

  function remove(characterId: string) {
    onChange(rows.filter((r) => r.characterId !== characterId));
  }

  function add(characterId: string, glyph: string) {
    if (assignedIds.has(characterId)) return;
    onChange([
      ...rows,
      { characterId, glyph, sortOrder: rows.length },
    ]);
    setSearch('');
  }

  return (
    <Card>
      <CardHeader>
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <CardTitle className="text-base">Characters</CardTitle>
            <CardDescription>
              Ordered assignment ({rows.length}). Order is the lesson sequence
              learners follow.
            </CardDescription>
          </div>
        </div>
      </CardHeader>
      <CardContent className="space-y-4">
        <div className="space-y-1.5">
          <label
            htmlFor="assign-search"
            className="text-sm font-medium leading-none"
          >
            Add a character
          </label>
          <Input
            id="assign-search"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search by glyph or meaning…"
            autoComplete="off"
            disabled={disabled}
          />
          {debouncedSearch ? (
            <div className="rounded-md border border-border bg-muted/30">
              {searchLoading ? (
                <p className="px-3 py-2 text-sm text-muted-foreground">
                  Searching…
                </p>
              ) : candidates.length === 0 ? (
                <p className="px-3 py-2 text-sm text-muted-foreground">
                  No matching characters available to add.
                </p>
              ) : (
                <ul className="divide-y">
                  {candidates.map((character) => (
                    <li
                      key={character.id}
                      className="flex items-center justify-between gap-3 px-3 py-2"
                    >
                      <div className="flex min-w-0 items-center gap-3">
                        <span className="text-lg font-serif">
                          {character.glyph}
                        </span>
                        <span className="truncate text-sm text-muted-foreground">
                          {character.meanings[0] ?? ''}
                        </span>
                      </div>
                      <Button
                        type="button"
                        size="sm"
                        variant="outline"
                        onClick={() => add(character.id, character.glyph)}
                        disabled={disabled}
                      >
                        Add
                      </Button>
                    </li>
                  ))}
                </ul>
              )}
            </div>
          ) : null}
        </div>

        {rows.length === 0 ? (
          <p className="text-sm text-muted-foreground">
            No characters assigned yet. Search above to add the first one.
          </p>
        ) : (
          <ol className="space-y-2">
            {rows.map((row, index) => (
              <li
                key={row.characterId}
                className="flex items-center gap-3 rounded-md border border-border px-3 py-2"
              >
                <span
                  className="w-6 shrink-0 text-center text-xs font-medium text-muted-foreground"
                  aria-label={`Position ${index + 1}`}
                >
                  {index + 1}
                </span>
                <span className="text-xl font-serif" aria-hidden="true">
                  {row.glyph}
                </span>
                <span className="min-w-0 flex-1 truncate text-sm text-muted-foreground">
                  {row.characterId}
                </span>
                <div className="flex shrink-0 gap-1">
                  <Button
                    type="button"
                    variant="outline"
                    size="sm"
                    onClick={() => move(index, -1)}
                    disabled={disabled || index === 0}
                    aria-label={`Move ${row.glyph} up`}
                  >
                    ↑
                  </Button>
                  <Button
                    type="button"
                    variant="outline"
                    size="sm"
                    onClick={() => move(index, 1)}
                    disabled={disabled || index === rows.length - 1}
                    aria-label={`Move ${row.glyph} down`}
                  >
                    ↓
                  </Button>
                  <Button
                    type="button"
                    variant="ghost"
                    size="sm"
                    className="text-destructive hover:text-destructive"
                    onClick={() => remove(row.characterId)}
                    disabled={disabled}
                    aria-label={`Remove ${row.glyph}`}
                  >
                    Remove
                  </Button>
                </div>
              </li>
            ))}
          </ol>
        )}
      </CardContent>
    </Card>
  );
}

interface LessonStatusBadgeProps {
  status: ContentStatus;
}

export function LessonStatusBadge({ status }: LessonStatusBadgeProps) {
  return (
    <Badge variant={statusBadgeVariant(status)}>{status}</Badge>
  );
}

/** Re-export LevelSummary for callers that need the type. */
export type { LevelSummary };
