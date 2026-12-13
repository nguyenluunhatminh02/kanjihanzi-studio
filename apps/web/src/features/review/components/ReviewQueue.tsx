"use client";

/**
 * Review queue orchestrator (PRD FR-040, FR-042, FR-044, sections 20.8, 24.4).
 *
 * - Stats panel (GET /review/stats)
 * - Language filter
 * - Due list (GET /review/due) with empty / loading / error states
 * - Start review session (reuses the practice writing canvas)
 */

import { useState } from "react";
import { Button } from "@/components/ui/button";
import { useDueReviewQueue, useReviewStats } from "../api";
import type { ReviewLanguageFilter } from "../types";
import { useReviewSession } from "../useReviewSession";
import { DueQueue } from "./DueQueue";
import { LanguageFilter } from "./LanguageFilter";
import { ReviewSession } from "./ReviewSession";
import { ReviewStatsPanel } from "./ReviewStatsPanel";
import { ReviewSummary } from "./ReviewSummary";

export function ReviewQueue() {
  const [language, setLanguage] = useState<ReviewLanguageFilter>("all");

  const dueQuery = useDueReviewQueue(
    language === "all" ? undefined : language,
  );
  const statsQuery = useReviewStats();
  const session = useReviewSession();

  const items = dueQuery.data ?? [];

  // Active or finished session replaces the queue view.
  if (session.status === "active") {
    return <ReviewSession session={session} onExit={session.exit} />;
  }
  if (session.status === "finished") {
    return <ReviewSummary session={session} onDone={session.exit} />;
  }

  const handleStartAll = () => {
    session.start(items);
  };

  return (
    <div className="space-y-6">
      <ReviewStatsPanel
        stats={statsQuery.data}
        isLoading={statsQuery.isLoading}
      />

      <div className="flex flex-wrap items-center justify-between gap-3">
        <LanguageFilter
          value={language}
          onChange={setLanguage}
          disabled={session.isSubmitting}
        />
        <Button
          onClick={handleStartAll}
          disabled={items.length === 0 || dueQuery.isLoading}
        >
          Start review{items.length > 0 ? ` (${items.length})` : ""}
        </Button>
      </div>

      <DueQueue
        items={items}
        isLoading={dueQuery.isLoading}
        isFetchingMore={dueQuery.isFetchingNextPage}
        hasMore={dueQuery.hasNextPage}
        error={dueQuery.error}
        onLoadMore={() => void dueQuery.fetchNextPage()}
        onRetry={() => void dueQuery.refetch()}
        onStartFrom={(item) => {
          const startIndex = items.findIndex(
            (candidate) => candidate.characterId === item.characterId,
          );
          session.start(startIndex >= 0 ? items.slice(startIndex) : [item]);
        }}
      />
    </div>
  );
}
