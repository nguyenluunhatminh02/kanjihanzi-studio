'use client';

import { Badge } from '@/components/ui/badge';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Skeleton } from '@/components/ui/skeleton';
import { useAdminCharacters } from '@/lib/api/hooks/useAdmin';

/**
 * Admin character management shell (PRD 29.1, E09-02, FR-045).
 * List data loads via useAdminCharacters; edit forms are filled by the
 * characters admin feature agent.
 */
export function CharactersView() {
  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="text-2xl font-bold tracking-tight">Characters</h2>
          <p className="text-muted-foreground">
            Create and edit character metadata, readings and meanings.
          </p>
        </div>
        <Badge variant="outline">FR-045</Badge>
      </div>
      <AdminCharactersList />
    </div>
  );
}

function AdminCharactersList() {
  const { data, isLoading, isError, error } = useAdminCharacters();

  if (isLoading) {
    return (
      <Card>
        <CardHeader>
          <CardTitle className="text-base">All characters</CardTitle>
          <CardDescription>Loading character records…</CardDescription>
        </CardHeader>
        <CardContent className="space-y-2">
          {Array.from({ length: 5 }).map((_, i) => (
            <Skeleton key={i} className="h-8 w-full" />
          ))}
        </CardContent>
      </Card>
    );
  }

  if (isError) {
    return (
      <Card>
        <CardHeader>
          <CardTitle className="text-base">All characters</CardTitle>
          <CardDescription>
            Failed to load characters:{' '}
            {error instanceof Error ? error.message : 'Unknown error'}. The
            GET /admin/characters endpoint may not be implemented yet.
          </CardDescription>
        </CardHeader>
      </Card>
    );
  }

  const characters = data ?? [];

  return (
    <Card>
      <CardHeader>
        <CardTitle className="text-base">All characters</CardTitle>
        <CardDescription>
          {characters.length} record{characters.length === 1 ? '' : 's'} ·
          metadata editing forms are provided by the characters admin module.
        </CardDescription>
      </CardHeader>
      <CardContent>
        {characters.length === 0 ? (
          <p className="text-sm text-muted-foreground">
            No characters found. Create one or import stroke data first.
          </p>
        ) : (
          <ul className="divide-y">
            {characters.map((character) => (
              <li
                key={character.id}
                className="flex items-center justify-between gap-3 py-2 text-sm"
              >
                <div className="flex items-center gap-3">
                  <span className="font-medium">{character.glyph}</span>
                  <Badge variant="outline" className="text-xs">
                    {character.status}
                  </Badge>
                </div>
                <span className="text-muted-foreground">
                  {character.languageCode} · {character.strokeCount} strokes
                </span>
              </li>
            ))}
          </ul>
        )}
      </CardContent>
    </Card>
  );
}
