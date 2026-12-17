'use client';

/**
 * Active review session: reuses the practice writing canvas to write the
 * due character from memory, then records the self-assessed outcome via
 * POST /review/complete (PRD sections 16, 20.8, 24.3, FR-043).
 */

import dynamic from 'next/dynamic';
import { useCallback, useEffect, useMemo, useState } from 'react';
import type { CharacterStrokeData, UserStroke } from '@kanjihanzi/shared';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Card, CardContent } from '@/components/ui/card';
import { Progress } from '@/components/ui/progress';
import { Skeleton } from '@/components/ui/skeleton';
import type { CanvasMode } from '@/canvas/types';
import { useReviewStrokeData } from '../api';
import {
  REVIEW_OUTCOME_OPTIONS,
  SUGGESTED_ACTION_LABELS,
  SUGGESTED_ACTION_VARIANTS,
} from '../types';
import type { UseReviewSessionResult } from '../useReviewSession';
import { formatDueAt, formatMeanings, languageLabel } from '../utils';

// Canvas Engine loads only for the active session (PRD 26.1), same as practice.
const WritingCanvas = dynamic(() => import('@/canvas/WritingCanvas'), {
  ssr: false,
  loading: () => (
    <div
      className="w-full aspect-square max-w-[500px] mx-auto rounded-lg bg-muted animate-pulse"
      aria-hidden="true"
    />
  ),
});

/**
 * Canvas mode used for review sessions.
 *
 * The shared domain type PracticeMode includes "REVIEW" (PRD Appendix A.3:
 * review mode maps to spaced-repetition practice), but the canvas engine
 * currently exposes ANIMATION | TRACE | FREEHAND. Review is freehand recall
 * without the reference guide, so the session maps to FREEHAND.
 * TODO(canvas): add a first-class "REVIEW" member to CanvasMode and switch
 * this constant over.
 */
const REVIEW_CANVAS_MODE: CanvasMode = 'FREEHAND';

export interface ReviewSessionProps {
  session: UseReviewSessionResult;
  onExit: () => void;
}

export function ReviewSession({ session, onExit }: ReviewSessionProps) {
  const current = session.current;
  const position = session.index + 1;
  const total = session.queue.length;

  const [showGuide, setShowGuide] = useState(false);
  const [strokes, setStrokes] = useState<UserStroke[]>([]);
  // The glyph must stay hidden until the learner chooses to reveal it so a
  // "write from memory" recall cannot simply copy a visible character.
  const [revealed, setRevealed] = useState(false);

  const strokeQuery = useReviewStrokeData(current?.characterId ?? '');
  const strokeData: CharacterStrokeData | null = strokeQuery.data ?? null;

  // Reset per-item drawing state when moving to the next character.
  useEffect(() => {
    setStrokes([]);
    setShowGuide(false);
    setRevealed(false);
  }, [current?.characterId]);

  const handleStrokesChange = useCallback((next: UserStroke[]) => {
    setStrokes(next);
  }, []);

  // Imperative canvas controls bubble from the data-canvas-root container
  // (same contract as the practice page).
  const dispatchCanvasEvent = useCallback((name: string) => {
    const container = document.querySelector<HTMLElement>('[data-canvas-root]');
    container?.dispatchEvent(new CustomEvent(name));
  }, []);

  const handleUndo = useCallback(() => dispatchCanvasEvent('canvas:undo'), [dispatchCanvasEvent]);
  const handleClear = useCallback(() => dispatchCanvasEvent('canvas:clear'), [dispatchCanvasEvent]);
  const handleReplay = useCallback(
    () => dispatchCanvasEvent('canvas:replay'),
    [dispatchCanvasEvent],
  );

  const progressPercent = useMemo(
    () => (total > 0 ? ((position - 1) / total) * 100 : 0),
    [position, total],
  );

  if (!current) return null;

  return (
    <section aria-label="Review session" data-testid="review-session">
      {/* Session header: progress + exit */}
      <div className="mb-4 flex flex-wrap items-center gap-4">
        <div className="min-w-[180px] flex-1">
          <div className="mb-1 flex items-center justify-between text-sm">
            <span className="font-medium" aria-live="polite">
              Character {position} of {total}
            </span>
            <span className="text-muted-foreground">
              {strokes.length} stroke{strokes.length === 1 ? '' : 's'}
            </span>
          </div>
          <Progress value={progressPercent} aria-label="Session progress" />
        </div>
        <Button variant="outline" size="sm" onClick={onExit}>
          Exit session
        </Button>
      </div>

      {/* Character under review */}
      <Card className="mb-4">
        <CardContent className="flex flex-wrap items-center gap-4 py-4">
          {revealed ? (
            <div
              aria-hidden="true"
              className="flex h-20 w-20 shrink-0 items-center justify-center rounded-md border bg-muted/40 text-5xl"
              style={{ fontFamily: 'var(--font-noto-serif-jp), serif' }}
            >
              {current.glyph}
            </div>
          ) : (
            <button
              type="button"
              onClick={() => setRevealed(true)}
              className="flex h-20 w-20 shrink-0 items-center justify-center rounded-md border border-dashed bg-muted/20 text-sm text-muted-foreground transition-colors hover:bg-muted/40 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
            >
              Show character
            </button>
          )}
          <div className="min-w-0 flex-1">
            <p className="text-lg font-semibold">{formatMeanings(current.meanings)}</p>
            <div className="mt-1.5 flex flex-wrap gap-1.5">
              <Badge variant="outline">{languageLabel(current.language)}</Badge>
              <Badge variant={SUGGESTED_ACTION_VARIANTS[current.suggestedAction]}>
                {SUGGESTED_ACTION_LABELS[current.suggestedAction]}
              </Badge>
              <Badge variant="secondary">Due {formatDueAt(current.dueAt)}</Badge>
            </div>
            <p className="mt-1.5 text-sm text-muted-foreground">
              Write it from memory, then rate how it went.
            </p>
          </div>
        </CardContent>
      </Card>

      {/* Writing canvas (practice engine in review/freehand recall mode) */}
      <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
        <label className="flex items-center gap-2 text-sm">
          <input
            type="checkbox"
            checked={showGuide}
            onChange={(e) => setShowGuide(e.target.checked)}
            className="h-4 w-4 rounded border-input"
          />
          Show reference guide
        </label>

        <div className="flex flex-wrap gap-2">
          <Button variant="outline" size="sm" onClick={handleUndo} disabled={strokes.length === 0}>
            Undo stroke
          </Button>
          <Button variant="outline" size="sm" onClick={handleClear} disabled={strokes.length === 0}>
            Clear all
          </Button>
          <Button variant="outline" size="sm" onClick={handleReplay}>
            Replay animation
          </Button>
        </div>
      </div>

      {/*
        Stroke-asset states: pending → skeleton; missing characterId →
        static notice; fetch failure (404/corrupt) → error card with retry.
        Never mount WritingCanvas with null strokeData on error — its
        "Loading character…" overlay would spin forever and block input.
      */}
      {!current.characterId ? (
        <p
          className="mx-auto max-w-[500px] rounded-lg border border-dashed p-6 text-center text-sm text-muted-foreground"
          role="status"
        >
          No stroke data available for this character — write from memory.
        </p>
      ) : strokeQuery.isPending ? (
        <Skeleton
          className="mx-auto aspect-square w-full max-w-[500px] rounded-lg"
          aria-label="Loading stroke data"
        />
      ) : strokeQuery.isError || !strokeData ? (
        <div
          role="alert"
          className="mx-auto max-w-[500px] rounded-lg border border-destructive/30 bg-destructive/10 p-6 text-sm text-destructive"
        >
          <p className="font-semibold">Stroke guide unavailable</p>
          <p className="mt-1 text-muted-foreground">
            The stroke asset for this character failed to load (missing or corrupt).
            You can retry, or rate the review from memory below.
          </p>
          <button
            type="button"
            onClick={() => void strokeQuery.refetch()}
            className="mt-3 inline-flex items-center justify-center rounded-md bg-primary px-4 py-2 text-sm font-medium text-primary-foreground hover:bg-primary/90"
          >
            Retry
          </button>
        </div>
      ) : (
        <div data-canvas-root>
          <WritingCanvas
            strokeData={strokeData}
            mode={REVIEW_CANVAS_MODE}
            showGuide={showGuide}
            onStrokesChange={handleStrokesChange}
          />
        </div>
      )}

      {/* Outcome self-assessment (PRD 24.3 interval table) */}
      <div className="mt-6" role="group" aria-label="Rate this review">
        <p className="mb-2 text-sm font-medium">How did it go?</p>
        <div className="grid grid-cols-2 gap-2 sm:grid-cols-4">
          {REVIEW_OUTCOME_OPTIONS.map((option) => (
            <button
              key={option.outcome}
              type="button"
              disabled={session.isSubmitting}
              onClick={() => {
                void session.submitOutcome(option.outcome);
              }}
              className="flex flex-col items-center gap-0.5 rounded-md border border-border bg-background px-3 py-2.5 text-sm transition-colors hover:bg-muted focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 focus-visible:ring-offset-background disabled:opacity-50 disabled:cursor-not-allowed"
              aria-label={`${option.label} — ${option.hint}`}
            >
              <span className="font-semibold">{option.label}</span>
              <span className="text-xs text-muted-foreground">{option.hint}</span>
            </button>
          ))}
        </div>
      </div>

      {/* Submission error, announced politely */}
      <p className="mt-3 min-h-5 text-sm text-destructive" role="alert" aria-live="polite">
        {session.error ?? ''}
      </p>
    </section>
  );
}
