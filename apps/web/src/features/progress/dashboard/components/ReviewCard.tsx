'use client';

/**
 * Today's Review card (PRD section 10.2).
 * Shows due character count and CTA to start review session.
 */

import Link from 'next/link';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { BookOpen } from 'lucide-react';

interface ReviewCardProps {
  dueCount: number;
}

export function ReviewCard({ dueCount }: ReviewCardProps) {
  const hasDueReviews = dueCount > 0;

  return (
    <Card>
      <CardHeader>
        <CardTitle className="text-lg flex items-center gap-2">
          <BookOpen className="h-5 w-5" />
          Today&apos;s Review
        </CardTitle>
      </CardHeader>
      <CardContent className="space-y-4">
        <div className="text-center py-4">
          <p className="text-4xl font-bold">{dueCount}</p>
          <p className="text-sm text-muted-foreground mt-1">
            {dueCount === 1 ? 'character' : 'characters'} due
          </p>
        </div>

        {hasDueReviews ? (
          <Link
            href="/review"
            className="inline-flex items-center justify-center gap-2 whitespace-nowrap rounded-md text-sm font-medium h-10 px-4 py-2 bg-primary text-primary-foreground shadow-sm hover:bg-primary/90 active:bg-primary/85 transition-colors duration-150 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 focus-visible:ring-offset-background w-full"
          >
            Start Review
            <BookOpen className="ml-2 h-4 w-4" />
          </Link>
        ) : (
          <div className="text-center">
            <Badge variant="secondary" className="text-sm">
              All caught up!
            </Badge>
            <p className="text-xs text-muted-foreground mt-2">
              No characters due for review right now.
            </p>
          </div>
        )}
      </CardContent>
    </Card>
  );
}
