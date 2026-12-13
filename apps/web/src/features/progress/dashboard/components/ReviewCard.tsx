'use client';

/**
 * Today's Review card (PRD section 10.2).
 * Shows due character count and a secondary CTA to start a review session.
 * Deliberately styled as the secondary path so the dashboard keeps one
 * clear primary "Start today's practice" CTA (ContinueLearningCard).
 */

import Link from 'next/link';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { buttonVariants } from '@/components/ui/button';
import { BookOpen, CheckCircle2 } from 'lucide-react';
import { cn } from '@/lib/utils';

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
          <p
            className={`text-4xl font-bold ${hasDueReviews ? 'text-primary' : 'text-muted-foreground'}`}
          >
            {dueCount}
          </p>
          <p className="text-sm text-muted-foreground mt-1">
            {dueCount === 1 ? 'character' : 'characters'} due
          </p>
        </div>

        {hasDueReviews ? (
          <>
            <Link href="/review" className={cn(buttonVariants.outline, 'w-full h-10')}>
              <BookOpen className="mr-2 h-4 w-4" />
              Review {dueCount} now
            </Link>
            <p className="text-xs text-muted-foreground text-center">
              Keeps your streak alive — clears in a few minutes.
            </p>
          </>
        ) : (
          <div className="text-center space-y-2">
            <Badge variant="secondary" className="text-sm gap-1.5">
              <CheckCircle2 className="h-3.5 w-3.5" aria-hidden="true" />
              All caught up!
            </Badge>
            <p className="text-xs text-muted-foreground">
              Nothing due right now — head back to today&apos;s lesson when you&apos;re ready.
            </p>
          </div>
        )}
      </CardContent>
    </Card>
  );
}
