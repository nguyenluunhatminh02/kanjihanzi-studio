'use client';

/**
 * Recently Practiced row (PRD section 10.2).
 * Shows a horizontal scrollable list of recently practiced characters.
 */

import Link from 'next/link';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { Skeleton } from '@/components/ui/skeleton';
import { buttonVariants } from '@/components/ui/button';
import { cn } from '@/lib/utils';
import type { RecentPracticeEntry } from '../types';

interface RecentlyPracticedRowProps {
  entries: RecentPracticeEntry[];
  isLoading?: boolean;
}

export function RecentlyPracticedRow({ entries, isLoading = false }: RecentlyPracticedRowProps) {
  if (isLoading) {
    return (
      <Card>
        <CardHeader>
          <CardTitle className="text-lg">Recently Practiced</CardTitle>
        </CardHeader>
        <CardContent>
          <div className="flex gap-3 overflow-x-auto pb-2">
            {Array.from({ length: 5 }).map((_, i) => (
              <Skeleton key={i} className="h-20 w-20 flex-shrink-0 rounded-lg" />
            ))}
          </div>
        </CardContent>
      </Card>
    );
  }

  if (entries.length === 0) {
    return (
      <Card>
        <CardHeader>
          <CardTitle className="text-lg">Recently Practiced</CardTitle>
        </CardHeader>
        <CardContent>
          <div className="text-center py-4 space-y-3">
            <p className="text-muted-foreground">
              No characters practiced yet. Start learning to see your progress here.
            </p>
            <Link href="/learn" className={cn(buttonVariants.outline, 'h-10 inline-flex')}>
              Start learning
            </Link>
          </div>
        </CardContent>
      </Card>
    );
  }

  return (
    <Card>
      <CardHeader>
        <CardTitle className="text-lg">Recently Practiced</CardTitle>
      </CardHeader>
      <CardContent>
        <div className="flex gap-3 overflow-x-auto pb-2">
          {entries.map((entry) => (
            <Link
              key={entry.characterId}
              href={`/characters/${entry.characterId}`}
              aria-label={`Character ${entry.glyph || '?'}${entry.language ? ` (${entry.language === 'ja' ? 'Japanese' : 'Chinese'})` : ''}`}
              className="flex flex-col items-center gap-2 flex-shrink-0 group"
            >
              <div
                className="h-20 w-20 rounded-lg border bg-card flex items-center justify-center text-4xl font-serif transition-colors group-hover:border-primary/40 group-hover:bg-accent/40"
                aria-hidden="true"
              >
                {entry.glyph || '?'}
              </div>
              {entry.language && (
                <Badge variant="outline" className="text-[10px]">
                  {entry.language === 'ja' ? 'JA' : 'ZH'}
                </Badge>
              )}
            </Link>
          ))}
        </div>
      </CardContent>
    </Card>
  );
}
