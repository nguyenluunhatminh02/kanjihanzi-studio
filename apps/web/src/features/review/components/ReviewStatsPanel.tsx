"use client";

/**
 * Review statistics cards for GET /review/stats (PRD FR-044, section 20.8).
 */

import { Card, CardContent } from "@/components/ui/card";
import { Skeleton } from "@/components/ui/skeleton";
import type { ReviewStats } from "@kanjihanzi/shared";

export interface ReviewStatsPanelProps {
  stats: ReviewStats | undefined;
  isLoading: boolean;
}

interface StatCard {
  label: string;
  value: string;
  hint: string;
}

export function ReviewStatsPanel({ stats, isLoading }: ReviewStatsPanelProps) {
  if (isLoading) {
    return (
      <section aria-label="Review statistics" aria-busy="true">
        <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
          {Array.from({ length: 4 }).map((_, i) => (
            <Skeleton key={i} className="h-20 w-full" />
          ))}
        </div>
      </section>
    );
  }

  if (!stats) {
    return null;
  }

  const cards: StatCard[] = [
    {
      label: "Due now",
      value: String(stats.dueCount),
      hint: "Waiting in your queue",
    },
    {
      label: "Scheduled",
      value: String(stats.scheduledCount),
      hint: "Active review schedules",
    },
    {
      label: "Reviewed (7 days)",
      value: String(stats.reviewedLast7Days),
      hint: "Completed this week",
    },
    {
      label: "Average interval",
      value:
        typeof stats.averageIntervalDays === "number"
          ? `${Math.round(stats.averageIntervalDays * 10) / 10}d`
          : "—",
      hint: "Spacing between reviews",
    },
  ];

  return (
    <section aria-label="Review statistics">
      <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
        {cards.map((card) => (
          <Card key={card.label} className="py-3">
            <CardContent className="px-4 py-0">
              <p className="text-xs font-medium text-muted-foreground">
                {card.label}
              </p>
              <p className="mt-1 text-2xl font-bold tabular-nums">
                {card.value}
              </p>
              <p className="mt-0.5 text-xs text-muted-foreground/80">
                {card.hint}
              </p>
            </CardContent>
          </Card>
        ))}
      </div>
    </section>
  );
}
