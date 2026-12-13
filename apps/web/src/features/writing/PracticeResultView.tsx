"use client";

/**
 * Writing Result view (PRD section 10.6).
 *
 * Shows the overall score, per-stroke pass/fail table, readable feedback
 * lines, Retry / Next Character actions, and the stroke-geometry scoring
 * disclaimer. Accepts the shared AttemptEvaluation produced by the browser
 * evaluator (PRD 17.12).
 */

import Link from "next/link";
import type { PracticeResult } from "@kanjihanzi/shared";
import type { AttemptEvaluation } from "@/canvas/evaluators";
import { Button } from "@/components/ui";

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
  PASSED: "Passed",
  NEEDS_IMPROVEMENT: "Needs Improvement",
  INCOMPLETE: "Incomplete",
};

const RESULT_BADGE_CLASSES: Record<PracticeResult, string> = {
  PASSED: "bg-green-100 text-green-800 border-green-200",
  NEEDS_IMPROVEMENT: "bg-amber-100 text-amber-800 border-amber-200",
  INCOMPLETE: "bg-muted text-muted-foreground border-border",
};

function passFailLabel(passed: boolean): string {
  return passed ? "Passed" : "Needs Improvement";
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
    (stroke) => !stroke.errors.includes("WRONG_DIRECTION"),
  );
  const shapeSimilarity = evaluation.strokes.every(
    (stroke) => stroke.passed || !stroke.errors.includes("SHAPE_MISMATCH"),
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
          <span className="text-xl font-medium text-muted-foreground">
            {" "}
            / 100
          </span>
        </p>
        <span
          className={`mt-3 inline-block rounded-full border px-3 py-1 text-xs font-semibold ${RESULT_BADGE_CLASSES[evaluation.result]}`}
        >
          {RESULT_LABEL[evaluation.result]}
        </span>
      </header>

      {/* Criteria summary (PRD 10.6 table) */}
      <table className="mb-6 w-full border-collapse text-sm">
        <caption className="sr-only">
          Evaluation criteria summary for this writing attempt
        </caption>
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
            <td className="py-2 text-right">
              {passFailLabel(criteria.strokeOrder)}
            </td>
          </tr>
          <tr className="border-b">
            <th scope="row" className="py-2 text-left font-normal">
              Stroke Direction
            </th>
            <td className="py-2 text-right">
              {passFailLabel(criteria.strokeDirection)}
            </td>
          </tr>
          <tr className="border-b">
            <th scope="row" className="py-2 text-left font-normal">
              Shape Similarity
            </th>
            <td className="py-2 text-right">
              {passFailLabel(criteria.shapeSimilarity)}
            </td>
          </tr>
        </tbody>
      </table>

      {/* Per-stroke pass/fail table + feedback (PRD 10.6) */}
      <div className="mb-6">
        <h3 className="mb-2 text-sm font-semibold">Feedback</h3>
        <table className="w-full border-collapse text-sm">
          <caption className="sr-only">
            Per-stroke evaluation results and feedback
          </caption>
          <thead>
            <tr className="border-b text-left text-muted-foreground">
              <th scope="col" className="py-2 font-medium">
                Stroke
              </th>
              <th scope="col" className="py-2 text-right font-medium">
                Score
              </th>
              <th scope="col" className="py-2 text-right font-medium">
                Status
              </th>
            </tr>
          </thead>
          <tbody>
            {evaluation.strokes.map((stroke, index) => (
              <tr key={stroke.strokeIndex} className="border-b align-top">
                <td className="py-2">
                  <span className="font-medium">Stroke {index + 1}</span>
                  <p className="mt-0.5 text-xs text-muted-foreground">
                    {stroke.feedback}
                  </p>
                </td>
                <td className="py-2 text-right tabular-nums">
                  {Math.round(stroke.score)}
                </td>
                <td className="py-2 text-right">
                  <span
                    className={
                      stroke.passed ? "text-green-700" : "text-amber-700"
                    }
                  >
                    {passFailLabel(stroke.passed)}
                  </span>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
        {evaluation.feedback ? (
          <p className="mt-3 text-sm text-muted-foreground">
            {evaluation.feedback}
          </p>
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
        This score reflects the application&apos;s stroke-geometry model, not
        a human aesthetic assessment.
      </p>

      <div className="flex flex-col gap-3 sm:flex-row sm:justify-between">
        <Button
          type="button"
          variant="outline"
          onClick={onRetry}
          disabled={isSubmitting}
        >
          Retry
          <kbd className="ml-1 rounded border border-border px-1 text-[10px] font-normal">
            Enter
          </kbd>
        </Button>
        {hasNextCharacter && nextCharacterHref ? (
          <Link href={nextCharacterHref}>
            <Button type="button" disabled={isSubmitting}>
              Next Character
            </Button>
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
