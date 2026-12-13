"use client";

/**
 * Review session state machine (PRD sections 20.8, 24.3).
 *
 * start() snapshots the due queue and fires review_started.
 * submitOutcome() POSTs /review/complete for the current item, records the
 * result, fires review_completed, and advances the queue.
 */

import { useCallback, useState } from "react";
import { useQueryClient } from "@tanstack/react-query";
import { ApiClientError } from "@/lib/api/client";
import { queryKeys } from "@/lib/api/hooks/queryKeys";
import { useCompleteReview } from "@/lib/api/hooks/useReview";
import type { ReviewDueItem, ReviewOutcome } from "@kanjihanzi/shared";
import { trackReviewCompleted, trackReviewStarted } from "./analytics";
import type {
  ReviewSessionItemResult,
  ReviewSessionStatus,
} from "./types";

export interface UseReviewSessionResult {
  status: ReviewSessionStatus;
  /** Queue snapshot taken when the session started. */
  queue: ReviewDueItem[];
  /** Zero-based index of the item currently being reviewed. */
  index: number;
  /** The item under review, or null when no session is active. */
  current: ReviewDueItem | null;
  /** Successfully completed items in order. */
  results: ReviewSessionItemResult[];
  /** True while POST /review/complete is in flight. */
  isSubmitting: boolean;
  /** User-facing error from the last submission attempt. */
  error: string | null;
  /** Start a session over the given queue (no-op when empty). */
  start: (queue: ReviewDueItem[]) => void;
  /** Submit the self-assessed outcome for the current item. */
  submitOutcome: (outcome: ReviewOutcome) => Promise<void>;
  /** Leave the session and refresh the queue. */
  exit: () => void;
}

export function useReviewSession(): UseReviewSessionResult {
  const [status, setStatus] = useState<ReviewSessionStatus>("idle");
  const [queue, setQueue] = useState<ReviewDueItem[]>([]);
  const [index, setIndex] = useState(0);
  const [results, setResults] = useState<ReviewSessionItemResult[]>([]);
  const [error, setError] = useState<string | null>(null);

  const queryClient = useQueryClient();
  const completeReview = useCompleteReview();

  const start = useCallback((nextQueue: ReviewDueItem[]) => {
    if (nextQueue.length === 0) return;

    setQueue(nextQueue);
    setIndex(0);
    setResults([]);
    setError(null);
    setStatus("active");

    const languages = Array.from(
      new Set(nextQueue.map((item) => item.language)),
    ).join(",");

    trackReviewStarted({
      queueSize: nextQueue.length,
      languages,
    });
  }, []);

  const submitOutcome = useCallback(
    async (outcome: ReviewOutcome) => {
      const item = queue[index];
      if (!item || status !== "active") return;

      setError(null);

      try {
        const response = await completeReview.mutateAsync({
          characterId: item.characterId,
          outcome,
        });
        const payload = response.data;

        setResults((prev) => [
          ...prev,
          {
            item,
            outcome,
            intervalDays: payload.intervalDays,
            nextReviewAt: payload.nextReviewAt,
          },
        ]);

        trackReviewCompleted({
          characterId: item.characterId,
          language: item.language,
          outcome,
          intervalDays: payload.intervalDays,
          position: index + 1,
          queueSize: queue.length,
        });

        if (index + 1 >= queue.length) {
          setStatus("finished");
        } else {
          setIndex((prev) => prev + 1);
        }
      } catch (err) {
        if (err instanceof ApiClientError) {
          setError(err.message);
        } else {
          setError("Could not save the review. Please try again.");
        }
      }
    },
    [completeReview, index, queue, status],
  );

  const exit = useCallback(() => {
    setStatus("idle");
    setQueue([]);
    setIndex(0);
    setResults([]);
    setError(null);
    // Refresh due list and stats so the queue reflects completed reviews.
    void queryClient.invalidateQueries({ queryKey: queryKeys.review.all });
  }, [queryClient]);

  return {
    status,
    queue,
    index,
    current: status === "active" ? queue[index] ?? null : null,
    results,
    isSubmitting: completeReview.isPending,
    error,
    start,
    submitOutcome,
    exit,
  };
}
