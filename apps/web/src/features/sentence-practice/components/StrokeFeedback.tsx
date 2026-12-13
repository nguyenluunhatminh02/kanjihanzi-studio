'use client';

/**
 * Stroke feedback component for sentence practice workspace.
 * Displays feedback after character completion or error states.
 */

export interface StrokeFeedbackProps {
  /** Success message when character is completed. */
  successMessage?: string | null;
  /** Error message when completion fails. */
  errorMessage?: string | null;
  /** Whether the completion is in progress. */
  isCompleting?: boolean;
}

export function StrokeFeedback({
  successMessage,
  errorMessage,
  isCompleting,
}: StrokeFeedbackProps) {
  if (isCompleting) {
    return (
      <div className="rounded-lg border bg-blue-50 dark:bg-blue-950/20 p-4">
        <div className="flex items-center gap-2">
          <div className="h-4 w-4 animate-spin rounded-full border-2 border-blue-600 border-t-transparent" />
          <span className="text-sm text-blue-900 dark:text-blue-100">Saving progress...</span>
        </div>
      </div>
    );
  }

  if (successMessage) {
    return (
      <div className="rounded-lg border bg-green-50 dark:bg-green-950/20 p-4">
        <div className="flex items-center gap-2">
          <svg
            className="h-5 w-5 text-green-600"
            fill="none"
            viewBox="0 0 24 24"
            stroke="currentColor"
          >
            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M5 13l4 4L19 7" />
          </svg>
          <span className="text-sm font-medium text-green-900 dark:text-green-100">
            {successMessage}
          </span>
        </div>
      </div>
    );
  }

  if (errorMessage) {
    return (
      <div
        role="alert"
        className="rounded-lg border border-red-200 bg-red-50 dark:border-red-900 dark:bg-red-950/20 p-4"
      >
        <div className="flex items-start gap-2">
          <svg
            className="h-5 w-5 text-red-600 flex-shrink-0 mt-0.5"
            fill="none"
            viewBox="0 0 24 24"
            stroke="currentColor"
          >
            <path
              strokeLinecap="round"
              strokeLinejoin="round"
              strokeWidth={2}
              d="M12 8v4m0 4h.01M21 12a9 9 0 11-18 0 9 9 0 0118 0z"
            />
          </svg>
          <div className="flex-1">
            <p className="text-sm font-medium text-red-900 dark:text-red-100">{errorMessage}</p>
            <p className="mt-1 text-xs text-red-700 dark:text-red-300">
              You can try again or continue to the next character.
            </p>
          </div>
        </div>
      </div>
    );
  }

  return null;
}
