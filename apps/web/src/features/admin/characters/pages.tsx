'use client';

import Link from 'next/link';
import { useParams } from 'next/navigation';
import { Skeleton } from '@/components/ui';
import { useAdminCharacter } from '@/lib/api/hooks/useAdmin';
import { CharacterForm } from './CharacterForm';
import { CharactersList } from './CharactersList';

/** Client page body for /admin/characters (list + search). */
export function CharactersAdminPage() {
  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="text-2xl font-bold tracking-tight">Characters</h2>
          <p className="text-muted-foreground">
            Search, create and edit character metadata, readings, meanings and
            curriculum mappings (FR-045).
          </p>
        </div>
      </div>
      <CharactersList />
    </div>
  );
}

/** Client page body for /admin/characters/new. */
export function CharacterCreatePage() {
  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="text-2xl font-bold tracking-tight">New character</h2>
          <p className="text-muted-foreground">
            Create a character record with readings, meanings and optional
            curriculum mappings.
          </p>
        </div>
        <Link
          href="/admin/characters"
          className="text-sm text-muted-foreground hover:text-foreground"
        >
          ← Back to list
        </Link>
      </div>
      <CharacterForm />
    </div>
  );
}

/** Client page body for /admin/characters/[id]. */
export function CharacterEditPage() {
  const params = useParams<{ id: string }>();
  const id = params.id;
  const { data, isLoading, isError, error } = useAdminCharacter(id);

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="text-2xl font-bold tracking-tight">
            {isLoading ? 'Loading character…' : data ? `Edit ${data.glyph}` : 'Edit character'}
          </h2>
          <p className="text-muted-foreground">
            Update metadata, readings, meanings, publish state and curriculum
            mappings.
          </p>
        </div>
        <Link
          href="/admin/characters"
          className="text-sm text-muted-foreground hover:text-foreground"
        >
          ← Back to list
        </Link>
      </div>

      {isLoading ? (
        <div className="space-y-4" aria-busy="true" aria-label="Loading character">
          <Skeleton className="h-64 w-full" />
          <Skeleton className="h-40 w-full" />
        </div>
      ) : isError || !data ? (
        <div
          role="alert"
          className="rounded-md border border-destructive/40 bg-destructive/10 px-4 py-3 text-sm text-destructive"
        >
          <p className="font-medium">Could not load character</p>
          <p className="mt-1">
            {error instanceof Error ? error.message : 'Unknown error'}. The GET
            /admin/characters/:id endpoint may not be implemented yet.
          </p>
        </div>
      ) : (
        <CharacterForm detail={data} />
      )}
    </div>
  );
}
