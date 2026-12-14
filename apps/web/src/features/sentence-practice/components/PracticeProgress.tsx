'use client';

/**
 * Practice progress component for sentence practice workspace.
 *
 * Primary metric is completed / practiceable (the denominator the learner
 * can actually finish). Unsupported characters are shown as a secondary
 * count so the sentence-level total never inflates the progress bar.
 */

export interface PracticeProgressProps {
  completed: number;
  /** Characters with stroke data (the real denominator). */
  practiceable: number;
  /** Characters without stroke data (secondary note). */
  unsupported?: number;
  percent: number;
}

export function PracticeProgress({
  completed,
  practiceable,
  unsupported = 0,
  percent,
}: PracticeProgressProps) {
  return (
    <div className="rounded-lg border bg-card p-4">
      <div className="flex items-center justify-between mb-2">
        <span className="text-sm font-medium text-muted-foreground">Progress</span>
        <span className="text-sm font-semibold tabular-nums">
          {completed} / {practiceable}
        </span>
      </div>

      <div className="relative h-2 w-full overflow-hidden rounded-full bg-muted">
        <div
          className="absolute inset-y-0 left-0 rounded-full bg-primary transition-all duration-300"
          style={{ width: `${Math.min(100, Math.max(0, percent))}%` }}
        />
      </div>

      <p className="mt-2 text-xs text-muted-foreground tabular-nums">
        {percent.toFixed(0)}% complete
      </p>

      {unsupported > 0 && (
        <p className="mt-1 text-xs text-muted-foreground tabular-nums">
          {unsupported} unsupported
        </p>
      )}
    </div>
  );
}
