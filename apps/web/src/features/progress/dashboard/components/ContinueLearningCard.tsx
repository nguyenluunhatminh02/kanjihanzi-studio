'use client';

/**
 * Continue Learning card (PRD section 10.2).
 * Shows the recommended next lesson with a CTA button.
 */

import Link from 'next/link';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { ArrowRight } from 'lucide-react';
import type { DashboardLessonRef } from '../types';
import { languageLabel } from '../stats';

interface ContinueLearningCardProps {
  nextLesson: DashboardLessonRef | null;
}

export function ContinueLearningCard({ nextLesson }: ContinueLearningCardProps) {
  if (!nextLesson) {
    return (
      <Card>
        <CardHeader>
          <CardTitle className="text-lg">Continue Learning</CardTitle>
        </CardHeader>
        <CardContent>
          <p className="text-muted-foreground">
            You have completed all available lessons. Check back soon for new content.
          </p>
        </CardContent>
      </Card>
    );
  }

  return (
    <Card>
      <CardHeader>
        <CardTitle className="text-lg">Continue Learning</CardTitle>
      </CardHeader>
      <CardContent className="space-y-4">
        <div className="space-y-2">
          <div className="flex items-center gap-2 flex-wrap">
            <Badge variant="secondary">{languageLabel(nextLesson.language)}</Badge>
            <Badge variant="outline">{nextLesson.trackName}</Badge>
            <Badge variant="outline">{nextLesson.levelName}</Badge>
          </div>
          <p className="text-sm text-muted-foreground">
            Lesson {String(nextLesson.sortOrder).padStart(2, '0')}
          </p>
          <h3 className="text-xl font-semibold">{nextLesson.title}</h3>
        </div>

        <Link
          href={`/learn/${nextLesson.language}/${nextLesson.id}`}
          className="inline-flex items-center justify-center gap-2 whitespace-nowrap rounded-md text-sm font-medium h-10 px-4 py-2 bg-primary text-primary-foreground shadow-sm hover:bg-primary/90 active:bg-primary/85 transition-colors duration-150 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 focus-visible:ring-offset-background w-full"
        >
          Continue
          <ArrowRight className="ml-2 h-4 w-4" />
        </Link>
      </CardContent>
    </Card>
  );
}
