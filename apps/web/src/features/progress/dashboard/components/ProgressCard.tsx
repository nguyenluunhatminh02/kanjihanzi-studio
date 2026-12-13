"use client";

/**
 * Per-language progress card (PRD section 10.2).
 * Shows completed lessons, mastered/learning counts, and progress bar.
 */

import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Progress } from "@/components/ui/progress";
import { Badge } from "@/components/ui/badge";
import type { LanguageProgressStats, LanguageCode } from "@kanjihanzi/shared";
import { languageLabel } from "../stats";

interface ProgressCardProps {
  language: LanguageCode;
  stats: LanguageProgressStats;
  trackName?: string;
}

export function ProgressCard({ language, stats, trackName }: ProgressCardProps) {
  const completionPercent = stats.totalLessons > 0
    ? Math.round((stats.completedLessons / stats.totalLessons) * 100)
    : 0;

  return (
    <Card>
      <CardHeader>
        <CardTitle className="text-lg">{languageLabel(language)} Progress</CardTitle>
        {trackName && (
          <p className="text-sm text-muted-foreground">{trackName}</p>
        )}
      </CardHeader>
      <CardContent className="space-y-4">
        {/* Progress bar */}
        <div className="space-y-2">
          <div className="flex items-center justify-between text-sm">
            <span className="text-muted-foreground">Lessons completed</span>
            <span className="font-medium">
              {stats.completedLessons} / {stats.totalLessons}
            </span>
          </div>
          <Progress value={completionPercent} />
          <p className="text-xs text-muted-foreground text-right">
            {completionPercent}%
          </p>
        </div>

        {/* Character stats */}
        <div className="grid grid-cols-2 gap-3 pt-2">
          <div className="rounded-lg border p-3">
            <p className="text-xs text-muted-foreground">Learning</p>
            <p className="text-2xl font-bold">{stats.charactersLearning}</p>
          </div>
          <div className="rounded-lg border p-3">
            <p className="text-xs text-muted-foreground">Mastered</p>
            <p className="text-2xl font-bold">{stats.charactersMastered}</p>
          </div>
        </div>

        {/* Summary badge */}
        <div className="flex items-center gap-2 pt-2">
          <Badge variant="secondary">
            {stats.completedLessons} lessons
          </Badge>
          <Badge variant="outline">
            {stats.charactersMastered + stats.charactersLearning} characters
          </Badge>
        </div>
      </CardContent>
    </Card>
  );
}
