import type { Metadata } from 'next';
import { ProtectedRoute } from '@/features/auth/protected-route';
import { ReviewQueue } from '@/features/review';

export const metadata: Metadata = {
  title: 'Review Queue',
  description:
    'Characters due for spaced-repetition review, with writing practice and self-assessed outcomes.',
};

/**
 * Review queue page (PRD sections 10.5, 20.8, 24.4; FR-040, FR-044).
 * Server shell; all interactivity lives in features/review.
 * Due schedules are per-user (PRD E08-03), so guests are redirected to /login.
 */
export default function ReviewPage() {
  return (
    <ProtectedRoute>
      <div className="container mx-auto px-4 py-8 max-w-3xl">
        <header className="mb-6">
          <h1 className="text-3xl font-bold">Review Queue</h1>
          <p className="mt-2 text-muted-foreground">
            Characters due for review, prioritized by overdue date, past failures and mastery. Rate
            each one to reschedule it.
          </p>
        </header>

        <ReviewQueue />
      </div>
    </ProtectedRoute>
  );
}
