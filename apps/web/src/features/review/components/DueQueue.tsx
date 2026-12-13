"use client";

/**
 * Due review queue list with loading, error and empty states
 * (PRD FR-040, section 20.8).
 */

import Link from "next/link";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { Skeleton } from "@/components/ui/skeleton";
import { ApiClientError } from "@/lib/api/client";
import type { ReviewDueItem } from "@kanjihanzi/shared";
import {
  SUGGESTED_ACTION_LABELS,
  SUGGESTED_ACTION_VARIANTS,
} from "../types";
import { formatDueAt, formatMeanings, languageLabel } from "../utils";

export interface DueQueueProps {
  items: ReviewDueItem[];
  isLoading: boolean;
  isFetchingMore: boolean;
  hasMore: boolean;
  error: unknown;
  onLoadMore: () => void;
  onRetry: () => void;
  /** Start a session from the given item onward (whole queue when omitted). */
  onStartFrom: (item: ReviewDueItem) => void;
}

function isErrorUnauthorized(error: unknown): boolean {
  return error instanceof ApiClientError && error.statusCode === 401;
}

export function DueQueue({
  items,
  isLoading,
  isFetchingMore,
  hasMore,
  error,
  onLoadMore,
  onRetry,
  onStartFrom,
}: DueQueueProps) {
  // Loading: first page still in flight.
  if (isLoading && items.length === 0) {
    return (
      <ul aria-label="Due review characters" aria-busy="true">
        {Array.from({ length: 3 }).map((_, i) => (
          <li key={i} className="mb-3">
            <Skeleton className="h-24 w-full" />
          </li>
        ))}
      </ul>
    );
  }

  // Unauthorized: prompt sign-in.
  if (isErrorUnauthorized(error)) {
    return (
      <Card>
        <CardContent className="flex flex-col items-start gap-3 py-8">
          <h2 className="text-lg font-semibold">Sign in to review</h2>
          <p className="text-sm text-muted-foreground">
            Your review queue is tied to your account. Sign in to see which
            characters are due.
          </p>
          <Link
            href="/login"
            className="inline-flex h-10 items-center justify-center rounded-md bg-primary px-4 py-2 text-sm font-medium text-primary-foreground shadow-sm transition-colors hover:bg-primary/90"
          >
            Sign in
          </Link>
        </CardContent>
      </Card>
    );
  }

  // Other errors: retry.
  if (error && items.length === 0) {
    const message =
      error instanceof ApiClientError
        ? error.message
        : "Could not load your review queue.";
    return (
      <Card>
        <CardContent className="flex flex-col items-start gap-3 py-8">
          <h2 className="text-lg font-semibold">Something went wrong</h2>
          <p className="text-sm text-muted-foreground">{message}</p>
          <Button variant="outline" onClick={onRetry}>
            Try again
          </Button>
        </CardContent>
      </Card>
    );
  }

  // Empty state: nothing due (FR-040 satisfied, queue drained).
  if (items.length === 0) {
    return (
      <Card data-testid="review-empty-state">
        <CardContent className="flex flex-col items-center gap-3 py-12 text-center">
          <div
            aria-hidden="true"
            className="flex h-12 w-12 items-center justify-center rounded-full bg-emerald-100 text-emerald-700 dark:bg-emerald-950 dark:text-emerald-300"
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
          <h2 className="text-lg font-semibold">Nothing due right now</h2>
          <p className="max-w-sm text-sm text-muted-foreground">
            Your review queue is empty. Spaced repetition will bring
            characters back when they are due — keep practicing in the
            meantime.
          </p>
          <Link
            href="/practice"
            className="inline-flex h-10 items-center justify-center rounded-md bg-primary px-4 py-2 text-sm font-medium text-primary-foreground shadow-sm transition-colors hover:bg-primary/90"
          >
            Go to practice
          </Link>
        </CardContent>
      </Card>
    );
  }

  return (
    <div>
      <ul aria-label="Due review characters" className="space-y-3">
        {items.map((item) => (
          <li key={item.characterId}>
            <Card>
              <CardContent className="flex flex-wrap items-center gap-4 py-4">
                {/* Glyph */}
                <div
                  aria-hidden="true"
                  className="flex h-16 w-16 shrink-0 items-center justify-center rounded-md border bg-muted/40 text-4xl"
                  style={{ fontFamily: "var(--font-noto-serif-jp), serif" }}
                >
                  {item.glyph}
                </div>

                {/* Details */}
                <div className="min-w-0 flex-1">
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="font-medium">
                      {formatMeanings(item.meanings)}
                    </span>
                    <Badge variant="outline">
                      {languageLabel(item.language)}
                    </Badge>
                    <Badge variant={SUGGESTED_ACTION_VARIANTS[item.suggestedAction]}>
                      {SUGGESTED_ACTION_LABELS[item.suggestedAction]}
                    </Badge>
                  </div>
                  <p className="mt-1 text-sm text-muted-foreground">
                    Due {formatDueAt(item.dueAt)} ·{" "}
                    {item.strokeCount} stroke{item.strokeCount === 1 ? "" : "s"}{" "}
                    · every {item.intervalDays}d
                  </p>
                </div>

                {/* Action */}
                <Button
                  size="sm"
                  onClick={() => onStartFrom(item)}
                  aria-label={`Start review with ${item.glyph}`}
                >
                  Review
                </Button>
              </CardContent>
            </Card>
          </li>
        ))}
      </ul>

      {hasMore ? (
        <div className="mt-4 flex justify-center">
          <Button
            variant="outline"
            onClick={onLoadMore}
            loading={isFetchingMore}
          >
            Load more
          </Button>
        </div>
      ) : null}
    </div>
  );
}
