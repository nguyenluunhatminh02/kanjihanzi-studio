/**
 * Shared loading and error views for learning pages.
 */

import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";

interface LoadingPageProps {
  label?: string;
}

export function LearningPageLoading({ label = "Loading" }: LoadingPageProps) {
  return (
    <div className="space-y-6" aria-busy="true" aria-label={label}>
      <div className="space-y-2">
        <Skeleton className="h-4 w-32" />
        <Skeleton className="h-8 w-64" />
        <Skeleton className="h-4 w-96" />
      </div>
      <div className="grid gap-4 sm:grid-cols-2">
        {Array.from({ length: 4 }, (_, i) => (
          <Skeleton key={i} className="h-32 rounded-xl" />
        ))}
      </div>
    </div>
  );
}

interface ErrorPageProps {
  title?: string;
  message?: string;
  onRetry?: () => void;
}

export function LearningPageError({
  title = "Something went wrong",
  message,
  onRetry,
}: ErrorPageProps) {
  return (
    <div
      className="rounded-xl border border-destructive/30 bg-destructive/5 px-6 py-16 text-center"
      role="alert"
    >
      <p className="text-lg font-semibold text-destructive">{title}</p>
      <p className="mt-2 text-sm text-muted-foreground">
        {message ?? "An unexpected error occurred. Please try again."}
      </p>
      {onRetry && (
        <Button variant="outline" className="mt-6" onClick={onRetry}>
          Try again
        </Button>
      )}
    </div>
  );
}

interface EmptyStateProps {
  title: string;
  description?: string;
}

export function LearningPageEmpty({ title, description }: EmptyStateProps) {
  return (
    <div className="rounded-xl border border-border bg-muted/40 px-6 py-16 text-center">
      <p className="text-lg font-semibold">{title}</p>
      {description && (
        <p className="mt-2 text-sm text-muted-foreground">{description}</p>
      )}
    </div>
  );
}
