'use client';

/**
 * Writing Result view (PRD section 10.6).
 *
 * Shows the overall score, per-stroke pass/fail grouped into
 * "Needs work" and "Passed" sections with a teachable tip sentence and
 * visual cue per failed stroke, readable feedback lines, Retry /
 * Next Character actions, and the stroke-geometry scoring disclaimer.
 * Accepts the shared AttemptEvaluation produced by the browser
 * evaluator (PRD 17.12).
 */

import Link from 'next/link';
import { AlertTriangle, Check, CheckCircle2, Lightbulb } from 'lucide-react';
import type { StrokeErrorCode } from '@kanjihanzi/shared';
import type { PracticeResult } from '@kanjihanzi/shared';
import type { AttemptEvaluation } from '@/canvas/evaluators';
import { getStrokeErrorTip, primaryError } from '@/canvas/feedback';
import { Badge, Button, buttonVariants } from '@/components/ui';
import { cn } from '@/lib/utils';

export interface PracticeResultViewProps {
  /** Glyph shown in the result header (e.g. "日"). */
  glyph: string;
  evaluation: AttemptEvaluation;
  /** Save status note for the attempt (server or guest store). */
  saveNote: string | null;
  saveError: string | null;
  isSubmitting: boolean;
  hasNextCharacter: boolean;
  nextCharacterHref: string | null;
  onRetry: () => void;
}

const RESULT_LABEL: Record<PracticeResult, string> = {
  PASSED: 'Passed',
  NEEDS_IMPROVEMENT: 'Needs Improvement',
  INCOMPLETE: 'Incomplete',
};

const RESULT_BADGE_VARIANTS: Record<PracticeResult, 'success' | 'warning' | 'secondary'> = {
  PASSED: 'success',
  NEEDS_IMPROVEMENT: 'warning',
  INCOMPLETE: 'secondary',
};

/**
 * Short chip labels per stroke error code (presentational only).
 * Kept local so the result view stays self-contained.
 */
const ERROR_CHIP_LABELS: Record<StrokeErrorCode, string> = {
  WRONG_ORDER: 'Wrong order',
  WRONG_DIRECTION: 'Wrong direction',
  START_POINT_MISMATCH: 'Wrong start',
  END_POINT_MISMATCH: 'End point',
  SHAPE_MISMATCH: 'Shape',
  STROKE_TOO_SHORT: 'Too short',
  STROKE_TOO_LONG: 'Too long',
  INSUFFICIENT_COVERAGE: 'Coverage',
};

const FALLBACK_PASS_TIP = 'This stroke looks good.';
const FALLBACK_MISSING_TIP = 'This stroke is missing. Draw it to complete the character.';

function passFailLabel(passed: boolean): string {
  return passed ? 'Passed' : 'Needs Improvement';
}

/**
 * Resolve the teachable tip sentence for one stroke from the shared
 * errorCopy map (stroke number + glyph interpolated), falling back to the
 * evaluator's own feedback string only when no error code is present.
 */
function strokeTip(
  stroke: AttemptEvaluation['strokes'][number],
  index: number,
  glyph?: string,
  expectedNextNumber?: number,
): string {
  if (stroke.errors.length === 0) {
    return stroke.feedback?.trim() || FALLBACK_PASS_TIP;
  }
  if (stroke.score === 0 && stroke.errors.includes('INSUFFICIENT_COVERAGE')) {
    return FALLBACK_MISSING_TIP;
  }
  const primary = primaryError(stroke.errors);
  if (primary) {
    return getStrokeErrorTip(primary, {
      strokeNumber: index + 1,
      glyph,
      expectedNextNumber,
    });
  }
  return (
    stroke.feedback?.trim() ||
    `Stroke ${index + 1} needs another try — compare it with the guide path.`
  );
}

/**
 * Aggregate the three criteria rows from PRD 10.6:
 * Stroke Order / Stroke Direction / Shape Similarity.
 */
function summarizeCriteria(evaluation: AttemptEvaluation): {
  strokeOrder: boolean;
  strokeDirection: boolean;
  shapeSimilarity: boolean;
} {
  const strokeOrder = evaluation.order.correct;
  const strokeDirection = evaluation.strokes.every(
    (stroke) => !stroke.errors.includes('WRONG_DIRECTION'),
  );
  const shapeSimilarity = evaluation.strokes.every(
    (stroke) => stroke.passed || !stroke.errors.includes('SHAPE_MISMATCH'),
  );
  return { strokeOrder, strokeDirection, shapeSimilarity };
}

export function PracticeResultView({
  glyph,
  evaluation,
  saveNote,
  saveError,
  isSubmitting,
  hasNextCharacter,
  nextCharacterHref,
  onRetry,
}: PracticeResultViewProps) {
  const criteria = summarizeCriteria(evaluation);
  const score = Math.round(evaluation.overallScore);

  const failedStrokes = evaluation.strokes
    .map((stroke, index) => ({ stroke, index }))
    .filter(({ stroke }) => !stroke.passed);
  const passedStrokes = evaluation.strokes
    .map((stroke, index) => ({ stroke, index }))
    .filter(({ stroke }) => stroke.passed);

  return (
    <section
      aria-labelledby="practice-result-heading"
      className="mx-auto w-full max-w-2xl rounded-lg border bg-card p-6 shadow-sm"
    >
      <header className="mb-6 text-center">
        <h2
          id="practice-result-heading"
          className="text-sm font-semibold uppercase tracking-wide text-muted-foreground"
        >
          Practice Result
        </h2>
        <p className="mt-4 font-serif text-6xl leading-none" aria-hidden="true">
          {glyph}
        </p>
        <p className="mt-3 text-4xl font-bold tabular-nums">
          {score}
          <span className="text-xl font-medium text-muted-foreground"> / 100</span>
        </p>
        <Badge variant={RESULT_BADGE_VARIANTS[evaluation.result]} className="mt-3">
          {RESULT_LABEL[evaluation.result]}
        </Badge>

        {/* Result callout — explicit, non-color-only success/incomplete feedback. */}
        {evaluation.result === 'PASSED' ? (
          <div
            role="status"
            className="mx-auto mt-4 flex max-w-md items-start gap-2 rounded-md border border-emerald-500/30 bg-emerald-500/10 px-3 py-2.5 text-left text-sm text-emerald-700 dark:text-emerald-400"
          >
            <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0" aria-hidden="true" />
            <div>
              <p className="font-semibold">Character completed</p>
              <p className="mt-0.5 text-emerald-700/90 dark:text-emerald-400/90">
                Every stroke passed. Nice work — continue when you&apos;re ready.
              </p>
            </div>
          </div>
        ) : evaluation.result === 'INCOMPLETE' ? (
          <p role="status" className="mt-3 text-sm text-muted-foreground">
            Some strokes are still missing — draw every stroke, then submit again.
          </p>
        ) : null}
      </header>

      {/* Criteria summary (PRD 10.6 table) */}
      <table className="mb-6 w-full border-collapse text-sm">
        <caption className="sr-only">Evaluation criteria summary for this writing attempt</caption>
        <thead>
          <tr className="border-b text-left text-muted-foreground">
            <th scope="col" className="py-2 font-medium">
              Criterion
            </th>
            <th scope="col" className="py-2 text-right font-medium">
              Result
            </th>
          </tr>
        </thead>
        <tbody>
          <tr className="border-b">
            <th scope="row" className="py-2 text-left font-normal">
              Stroke Order
            </th>
            <td className="py-2 text-right">{passFailLabel(criteria.strokeOrder)}</td>
          </tr>
          <tr className="border-b">
            <th scope="row" className="py-2 text-left font-normal">
              Stroke Direction
            </th>
            <td className="py-2 text-right">{passFailLabel(criteria.strokeDirection)}</td>
          </tr>
          <tr className="border-b">
            <th scope="row" className="py-2 text-left font-normal">
              Shape Similarity
            </th>
            <td className="py-2 text-right">{passFailLabel(criteria.shapeSimilarity)}</td>
          </tr>
        </tbody>
      </table>

      {/* Per-stroke feedback grouped: needs-work vs passed (PRD 10.6) */}
      <div className="mb-6">
        <h3 className="mb-3 text-sm font-semibold">Feedback</h3>

        {/* Needs-work strokes: one teachable card each */}
        <div className="mb-4">
          <div className="mb-2 flex items-center gap-2">
            <Badge variant="warning">
              <AlertTriangle className="mr-1 h-3 w-3" aria-hidden="true" />
              Needs work
            </Badge>
            <span className="text-xs text-muted-foreground" aria-live="polite">
              {failedStrokes.length} of {evaluation.strokes.length} strokes
            </span>
          </div>

          {failedStrokes.length === 0 ? (
            <p className="rounded-md border border-emerald-500/30 bg-emerald-500/10 px-3 py-2 text-sm text-emerald-700 dark:text-emerald-400">
              Every stroke passed — nothing needs fixing here.
            </p>
          ) : (
            <ul className="flex flex-col gap-2">
              {failedStrokes.map(({ stroke, index }) => {
                const tip = strokeTip(
                  stroke,
                  index,
                  glyph,
                  evaluation.order.expectedNextIndex !== undefined
                    ? evaluation.order.expectedNextIndex + 1
                    : undefined,
                );
                return (
                  <li
                    key={stroke.strokeIndex}
                    className="rounded-lg border border-amber-200 bg-amber-50/70 p-3 dark:border-amber-900/60 dark:bg-amber-950/30"
                  >
                    <div className="flex items-start gap-3">
                      <Badge variant="warning" className="mt-0.5 shrink-0">
                        <AlertTriangle className="mr-1 h-3 w-3" aria-hidden="true" />
                        Stroke {stroke.strokeIndex + 1}
                      </Badge>
                      <div className="min-w-0 flex-1">
                        <p className="flex items-start gap-1.5 text-sm text-foreground">
                          <Lightbulb
                            className="mt-0.5 h-3.5 w-3.5 shrink-0 text-amber-600 dark:text-amber-400"
                            aria-hidden="true"
                          />
                          <span>{tip}</span>
                        </p>
                        {stroke.errors.length > 0 ? (
                          <div className="mt-2 flex flex-wrap gap-1.5">
                            {stroke.errors.map((code) => (
                              <Badge
                                key={code}
                                variant="warning"
                                className="px-2 py-0.5 text-[11px] font-medium"
                              >
                                {ERROR_CHIP_LABELS[code] ?? code}
                              </Badge>
                            ))}
                          </div>
                        ) : null}
                      </div>
                      <div className="shrink-0 text-right">
                        <span className="block text-sm font-semibold tabular-nums text-amber-800 dark:text-amber-300">
                          {Math.round(stroke.score)}
                        </span>
                        <span className="text-[11px] text-muted-foreground">score</span>
                      </div>
                    </div>
                  </li>
                );
              })}
            </ul>
          )}
        </div>

        {/* Passed strokes: compact chips */}
        <div>
          <div className="mb-2 flex items-center gap-2">
            <Badge variant="success">
              <CheckCircle2 className="mr-1 h-3 w-3" aria-hidden="true" />
              Passed
            </Badge>
            <span className="text-xs text-muted-foreground">
              {passedStrokes.length} of {evaluation.strokes.length} strokes
            </span>
          </div>

          {passedStrokes.length === 0 ? (
            <p className="text-sm text-muted-foreground">
              No strokes passed yet — retry and follow the guide path.
            </p>
          ) : (
            <ul className="flex flex-wrap gap-2">
              {passedStrokes.map(({ stroke }) => (
                <li
                  key={stroke.strokeIndex}
                  className="inline-flex items-center gap-1.5 rounded-full border border-emerald-200 bg-emerald-50 px-2.5 py-1 text-xs text-emerald-800 dark:border-emerald-800 dark:bg-emerald-950/40 dark:text-emerald-300"
                  title={stroke.feedback || FALLBACK_PASS_TIP}
                >
                  <Check className="h-3.5 w-3.5 text-emerald-600" aria-hidden="true" />
                  <span className="font-medium">Stroke {stroke.strokeIndex + 1}</span>
                  <span className="tabular-nums text-emerald-700/80">
                    {Math.round(stroke.score)}
                  </span>
                </li>
              ))}
            </ul>
          )}
        </div>

        {evaluation.feedback ? (
          <p className="mt-3 text-sm text-muted-foreground">{evaluation.feedback}</p>
        ) : null}
      </div>

      {/* Save status */}
      {saveError ? (
        <p
          role="alert"
          className="mb-4 rounded-md border border-destructive/30 bg-destructive/10 px-3 py-2 text-sm text-destructive"
        >
          {saveError}
        </p>
      ) : saveNote ? (
        <p className="mb-4 text-sm text-muted-foreground" aria-live="polite">
          {saveNote}
        </p>
      ) : null}

      {/* Disclaimer (PRD 10.6) */}
      <p className="mb-6 rounded-md bg-muted px-3 py-2 text-xs text-muted-foreground">
        This score reflects the application&apos;s stroke-geometry model, not a human aesthetic
        assessment.
      </p>

      <div className="flex flex-col gap-3 sm:flex-row sm:justify-between">
        <Button type="button" variant="outline" onClick={onRetry} disabled={isSubmitting}>
          Retry
          <kbd className="ml-1 rounded border border-border px-1 text-[10px] font-normal">
            Enter
          </kbd>
        </Button>
        {hasNextCharacter && nextCharacterHref ? (
          <Link
            href={nextCharacterHref}
            aria-disabled={isSubmitting || undefined}
            className={cn(
              buttonVariants.default,
              'h-10 px-4 py-2 text-sm',
              isSubmitting && 'pointer-events-none opacity-50',
            )}
          >
            Next Character
          </Link>
        ) : (
          <Button type="button" disabled>
            Next Character
          </Button>
        )}
      </div>
    </section>
  );
}
