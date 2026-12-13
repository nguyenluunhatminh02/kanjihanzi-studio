'use client';

/**
 * Continue Learning card (PRD section 10.2).
 * Shows the recommended next lesson with a prominent CTA button.
 * Designed to feel like a daily obligation - clear, actionable, no dead-ends.
 */

import Link from 'next/link';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { buttonVariants } from '@/components/ui/button';
import { ArrowRight, BookOpen, Sparkles } from 'lucide-react';
import { cn } from '@/lib/utils';
import type { DashboardLessonRef } from '../types';
import { languageLabel } from '../stats';

interface ContinueLearningCardProps {
  nextLesson: DashboardLessonRef | null;
}

export function ContinueLearningCard({ nextLesson }: ContinueLearningCardProps) {
  if (!nextLesson) {
    return (
      <Card className="border-primary/20 bg-gradient-to-br from-primary/5 to-transparent">
        <CardHeader>
          <CardTitle className="text-lg flex items-center gap-2">
            <Sparkles className="h-5 w-5 text-primary" />
            You&apos;re all caught up!
          </CardTitle>
        </CardHeader>
        <CardContent className="space-y-4">
          <p className="text-muted-foreground">
            Great work! You&apos;ve completed all available lessons. Keep your momentum going with
            review practice or explore characters you&apos;ve already learned.
          </p>
          <div className="flex flex-col gap-2 sm:flex-row">
            <Link href="/review" className={cn(buttonVariants.outline, 'flex-1 h-10')}>
              <BookOpen className="mr-2 h-4 w-4" />
              Review characters
            </Link>
            <Link href="/characters" className={cn(buttonVariants.outline, 'flex-1 h-10')}>
              Browse characters
            </Link>
          </div>
        </CardContent>
      </Card>
    );
  }

  return (
    <Card className="border-primary/30 bg-gradient-to-br from-primary/5 via-background to-background shadow-md">
      <CardHeader>
        <CardTitle className="text-lg flex items-center gap-2">
          <BookOpen className="h-5 w-5 text-primary" />
          Start today&apos;s practice
        </CardTitle>
        <p className="text-sm text-muted-foreground mt-1">Pick up where you left off</p>
      </CardHeader>
      <CardContent className="space-y-4">
        <div className="space-y-3">
          <div className="flex items-center gap-2 flex-wrap">
            <Badge variant="secondary" className="font-medium">
              {languageLabel(nextLesson.language)}
            </Badge>
            <Badge variant="outline">{nextLesson.trackName}</Badge>
            <Badge variant="outline">{nextLesson.levelName}</Badge>
          </div>
          <div className="rounded-lg border bg-background/50 p-3">
            <p className="text-xs font-medium text-muted-foreground uppercase tracking-wide mb-1">
              Lesson {String(nextLesson.sortOrder).padStart(2, '0')}
            </p>
            <h3 className="text-xl font-semibold leading-tight">{nextLesson.title}</h3>
          </div>
        </div>

        <Link
          href={`/learn/lesson/${nextLesson.id}`}
          className={cn(buttonVariants.default, 'w-full h-12 text-base font-semibold shadow-lg')}
        >
          Begin lesson
          <ArrowRight className="ml-2 h-5 w-5" />
        </Link>
      </CardContent>
    </Card>
  );
}
