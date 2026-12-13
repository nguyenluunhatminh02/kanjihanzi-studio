'use client';

/**
 * GitHub-style activity heatmap + streak badge (dashboard enhancement).
 *
 * Shows the last 12 weeks of practice as a Sunday-first grid with a
 * current/longest streak summary. Works for both authenticated (attempts
 * API) and guest (IndexedDB) data via useActivityHeatmap.
 *
 * Accessibility:
 * - Grid cells carry aria-labels with date + count (not color-only).
 * - Visible legend uses text labels for each intensity level.
 * - Streak badge prints the numeric streak alongside the flame icon.
 * - A screen-reader summary describes totals and streaks up front.
 */

import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { Skeleton } from '@/components/ui/skeleton';
import { CalendarDays, Flame } from 'lucide-react';
import { cn } from '@/lib/utils';
import { useActivityHeatmap } from '../hooks';
import type { ActivityDay, ActivityHeatmapData, ActivityLevel } from '../types';

const LEVEL_CLASSES: Record<ActivityLevel, string> = {
  0: 'bg-muted',
  1: 'bg-primary/25',
  2: 'bg-primary/50',
  3: 'bg-primary/75',
  4: 'bg-primary',
};

/** Human-readable count phrase used in aria-labels and tooltips. */
function countPhrase(count: number): string {
  if (count === 0) return 'no practices';
  return count === 1 ? '1 practice' : `${count} practices`;
}

/** Long-form date for accessible labels (e.g. "December 3, 2026"). */
function formatDayLabel(dateKey: string): string {
  const [year, month, day] = dateKey.split('-').map(Number);
  if (!year || !month || !day) return dateKey;
  return new Date(year, month - 1, day).toLocaleDateString('en-US', {
    month: 'long',
    day: 'numeric',
    year: 'numeric',
  });
}

/** Split the flat day list into week columns (7 days each). */
function toWeeks(days: readonly ActivityDay[]): ActivityDay[][] {
  const weeks: ActivityDay[][] = [];
  for (let i = 0; i < days.length; i += 7) {
    weeks.push(days.slice(i, i + 7));
  }
  return weeks;
}

/** Show a month abbreviation when the week starts a new month. */
function monthLabelForWeek(
  week: readonly ActivityDay[],
  previousWeek: readonly ActivityDay[] | undefined,
): string {
  const first = week[0];
  if (!first) return '';
  if (!previousWeek) {
    return new Date(
      Number(first.date.slice(0, 4)),
      Number(first.date.slice(5, 7)) - 1,
      1,
    ).toLocaleDateString('en-US', { month: 'short' });
  }
  const prev = previousWeek[0];
  if (!prev || first.date.slice(0, 7) !== prev.date.slice(0, 7)) {
    return new Date(
      Number(first.date.slice(0, 4)),
      Number(first.date.slice(5, 7)) - 1,
      1,
    ).toLocaleDateString('en-US', { month: 'short' });
  }
  return '';
}

interface ActivityHeatmapProps {
  /** Preloaded data; when omitted the component fetches via useActivityHeatmap. */
  data?: ActivityHeatmapData | null;
  isLoading?: boolean;
}

export function ActivityHeatmap({
  data: dataProp,
  isLoading: isLoadingProp,
}: ActivityHeatmapProps = {}) {
  const { data: fetchedData, isLoading: fetchedLoading } = useActivityHeatmap();
  const data = dataProp !== undefined ? dataProp : fetchedData;
  const isLoading = isLoadingProp !== undefined ? isLoadingProp : fetchedLoading;

  if (isLoading && !data) {
    return (
      <Card>
        <CardHeader>
          <CardTitle className="text-lg flex items-center gap-2">
            <CalendarDays className="h-5 w-5" aria-hidden="true" />
            Activity
          </CardTitle>
        </CardHeader>
        <CardContent className="space-y-4">
          <div className="flex items-center gap-3">
            <Skeleton className="h-6 w-32" />
            <Skeleton className="h-6 w-24" />
          </div>
          <Skeleton className="h-[110px] w-full max-w-[560px]" />
        </CardContent>
      </Card>
    );
  }

  if (!data) {
    return (
      <Card>
        <CardHeader>
          <CardTitle className="text-lg flex items-center gap-2">
            <CalendarDays className="h-5 w-5" aria-hidden="true" />
            Activity
          </CardTitle>
        </CardHeader>
        <CardContent>
          <p className="text-sm text-muted-foreground">
            Activity data is unavailable right now. Try refreshing the page.
          </p>
        </CardContent>
      </Card>
    );
  }

  const { days, streak, totalActivities } = data;
  const weeks = toWeeks(days);
  const activeDays = days.filter((day) => day.count > 0 && !day.isFuture);

  const summaryLabel = [
    `Practice activity for the last 12 weeks.`,
    `${totalActivities} total ${totalActivities === 1 ? 'practice' : 'practices'}.`,
    `Current streak: ${streak.current} ${streak.current === 1 ? 'day' : 'days'}.`,
    `Longest streak: ${streak.longest} ${streak.longest === 1 ? 'day' : 'days'}.`,
  ].join(' ');

  return (
    <Card>
      <CardHeader className="flex flex-row items-start justify-between gap-4 space-y-0">
        <div className="space-y-1.5">
          <CardTitle className="text-lg flex items-center gap-2">
            <CalendarDays className="h-5 w-5" aria-hidden="true" />
            Activity
          </CardTitle>
          <p className="text-sm text-muted-foreground">
            {totalActivities} {totalActivities === 1 ? 'practice' : 'practices'} in the last 12
            weeks
          </p>
        </div>

        <div className="flex flex-col items-end gap-2">
          <Badge
            variant={streak.current > 0 ? 'default' : 'secondary'}
            className="gap-1.5 text-sm"
            aria-label={`Current practice streak: ${streak.current} ${
              streak.current === 1 ? 'day' : 'days'
            }`}
          >
            <Flame className="h-3.5 w-3.5" aria-hidden="true" />
            {streak.current} {streak.current === 1 ? 'day' : 'days'}
          </Badge>
          <p className="text-xs text-muted-foreground">
            Longest: {streak.longest} {streak.longest === 1 ? 'day' : 'days'}
          </p>
        </div>
      </CardHeader>

      <CardContent className="space-y-4">
        {/* Screen-reader narrative + per-day list (not color-only). */}
        <div className="sr-only">
          <p>{summaryLabel}</p>
          <ul>
            {activeDays.map((day) => (
              <li key={day.date}>
                {formatDayLabel(day.date)}: {countPhrase(day.count)}
              </li>
            ))}
            {activeDays.length === 0 && <li>No practice recorded in this period.</li>}
          </ul>
        </div>

        {/* Month labels */}
        <div className="flex gap-1 pl-7" aria-hidden="true">
          {weeks.map((week, index) => (
            <div key={`month-${week[0]?.date ?? index}`} className="w-3 shrink-0">
              <span className="block text-[10px] leading-none text-muted-foreground">
                {monthLabelForWeek(week, weeks[index - 1])}
              </span>
            </div>
          ))}
        </div>

        <div className="flex gap-2">
          {/* Day-of-week labels (Sun-first rows). */}
          <div
            className="flex w-5 shrink-0 flex-col justify-between py-0.5 text-[10px] text-muted-foreground"
            aria-hidden="true"
          >
            <span />
            <span>Mon</span>
            <span />
            <span>Wed</span>
            <span />
            <span>Fri</span>
            <span />
          </div>

          {/* Grid: one column per week, 7 rows Sunday → Saturday. */}
          <div
            role="list"
            aria-label="Practice activity heatmap for the last 12 weeks, Sunday through Saturday"
            className="grid grid-flow-col grid-rows-7 gap-1"
          >
            {days.map((day) => (
              <div
                key={day.date}
                role="listitem"
                aria-label={`${formatDayLabel(day.date)}: ${countPhrase(day.count)}`}
                title={`${formatDayLabel(day.date)}: ${countPhrase(day.count)}`}
                className={cn(
                  'h-3 w-3 rounded-[3px]',
                  day.isFuture
                    ? 'border border-dashed border-border/60 bg-transparent'
                    : LEVEL_CLASSES[day.level],
                )}
              />
            ))}
          </div>
        </div>

        {/* Legend with explicit text levels (not color-only). */}
        <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-muted-foreground">
          <div className="flex items-center gap-1.5" aria-hidden="true">
            <span>Less</span>
            {([0, 1, 2, 3, 4] as ActivityLevel[]).map((level) => (
              <span
                key={level}
                className={cn(
                  'h-3 w-3 rounded-[3px]',
                  level === 0 && 'border border-border',
                  LEVEL_CLASSES[level],
                )}
              />
            ))}
            <span>More</span>
          </div>
          <p className="sr-only">
            Intensity legend: none; 1 to 2 practices; 3 to 5 practices; 6 to 9 practices; 10 or more
            practices.
          </p>
          <p aria-hidden="true">Levels: 0 · 1–2 · 3–5 · 6–9 · 10+</p>
        </div>
      </CardContent>
    </Card>
  );
}
