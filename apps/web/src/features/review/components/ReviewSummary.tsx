"use client";

/**
 * Session completion summary shown after the last due item is rated
 * (FR-043: learner completes the review exercise and sees the outcome).
 */

import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import type { ReviewOutcome } from "@kanjihanzi/shared";
import type { UseReviewSessionResult } from "../useReviewSession";
import { formatDueAt } from "../utils";

export interface ReviewSummaryProps {
  session: UseReviewSessionResult;
  onDone: () => void;
}

const OUTCOME_LABELS: Record<ReviewOutcome, string> = {
  FAILED: "Again",
  DIFFICULT: "Difficult",
  GOOD: "Good",
  EASY: "Easy",
};

export function ReviewSummary({ session, onDone }: ReviewSummaryProps) {
  const results = session.results;
  const counts = results.reduce<Record<ReviewOutcome, number>>(
    (acc, result) => {
      acc[result.outcome] += 1;
      return acc;
    },
    { FAILED: 0, DIFFICULT: 0, GOOD: 0, EASY: 0 },
  );

  return (
    <section aria-label="Review session summary" data-testid="review-summary">
      <Card>
        <CardContent className="py-8">
          <div className="text-center">
            <div
              aria-hidden="true"
              className="mx-auto flex h-12 w-12 items-center justify-center rounded-full bg-emerald-100 text-emerald-700 dark:bg-emerald-950 dark:text-emerald-300"
            >
              <svg
                width="24"
                height="24"
                viewBox="0 0 24 24"
                fill="none"
                stroke="currentColor"
                strokeWidth="2.5"
                strokeLinecap="round"
                strokeLinejoin="round"
              >
                <path d="M5 13l4 4L19 7" />
              </svg>
            </div>
            <h2 className="mt-3 text-xl font-bold">Session complete</h2>
            <p className="mt-1 text-sm text-muted-foreground">
              You reviewed {results.length} character
              {results.length === 1 ? "" : "s"}. The schedule has been updated.
            </p>
          </div>

          <div className="mt-5 flex flex-wrap justify-center gap-2">
            {(Object.keys(counts) as ReviewOutcome[])
              .filter((outcome) => counts[outcome] > 0)
              .map((outcome) => (
                <Badge key={outcome} variant="secondary">
                  {OUTCOME_LABELS[outcome]}: {counts[outcome]}
                </Badge>
              ))}
          </div>

          {results.length > 0 ? (
            <ul className="mx-auto mt-6 max-w-sm divide-y divide-border rounded-md border">
              {results.map((result) => (
                <li
                  key={result.item.characterId}
                  className="flex items-center justify-between gap-3 px-4 py-2 text-sm"
                >
                  <span
                    className="text-xl"
                    style={{ fontFamily: "var(--font-noto-serif-jp), serif" }}
                    aria-hidden="true"
                  >
                    {result.item.glyph}
                  </span>
                  <span className="text-muted-foreground">
                    {OUTCOME_LABELS[result.outcome]}
                  </span>
                  <span className="text-right text-xs text-muted-foreground">
                    next {result.intervalDays}d ·{" "}
                    {formatDueAt(result.nextReviewAt)}
                  </span>
                </li>
              ))}
            </ul>
          ) : null}

          <div className="mt-6 flex justify-center">
            <Button onClick={onDone}>Back to queue</Button>
          </div>
        </CardContent>
      </Card>
    </section>
  );
}
