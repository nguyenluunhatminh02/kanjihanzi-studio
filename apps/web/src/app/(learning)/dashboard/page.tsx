'use client';

/**
 * Dashboard page (PRD section 10.2).
 * Shows welcome message, per-language progress cards, continue learning,
 * today's review, and recently practiced characters.
 * Handles both authenticated and guest modes.
 */

import { useSession } from '@/features/auth/useSession';
import { GuestBannerSlot } from '@/features/auth/profile';
import { useDashboardData, useGuestDashboardData } from '@/features/progress/dashboard/hooks';
import { ProgressCard } from '@/features/progress/dashboard/components/ProgressCard';
import { ContinueLearningCard } from '@/features/progress/dashboard/components/ContinueLearningCard';
import { ReviewCard } from '@/features/progress/dashboard/components/ReviewCard';
import { RecentlyPracticedRow } from '@/features/progress/dashboard/components/RecentlyPracticedRow';
import { DashboardSkeleton } from '@/features/progress/dashboard/components/DashboardSkeleton';
import { ActivityHeatmap } from '@/features/progress/dashboard/components/ActivityHeatmap';
import { trackNameForLanguage } from '@/features/progress/dashboard/stats';

export default function DashboardPage() {
  const { isAuthenticated, user, isLoading: sessionLoading } = useSession();

  if (sessionLoading) {
    return <DashboardSkeleton />;
  }

  return (
    <div className="container mx-auto px-4 py-8 space-y-6">
      {/* Guest conversion banner (PRD 9.4) */}
      {!isAuthenticated && <GuestBannerSlot />}

      {/* Welcome message */}
      <div>
        <h1 className="text-3xl font-bold">
          {isAuthenticated && user?.displayName ? `Welcome back, ${user.displayName}!` : 'Welcome!'}
        </h1>
        <p className="mt-2 text-muted-foreground">
          {isAuthenticated
            ? "Here's your learning progress"
            : 'Start learning Japanese Kanji and Chinese Hanzi'}
        </p>
      </div>

      {/* Dashboard content based on auth state */}
      {isAuthenticated ? <AuthenticatedDashboard /> : <GuestDashboard />}
    </div>
  );
}

/**
 * Dashboard for authenticated users (server-side stats).
 */
function AuthenticatedDashboard() {
  const { summary, nextLesson, curriculum, isLoading, isError } = useDashboardData();

  if (isLoading) {
    return <DashboardSkeleton />;
  }

  if (isError || !summary) {
    return (
      <div className="rounded-lg border border-destructive/50 bg-destructive/10 p-6 text-center">
        <p className="text-destructive font-medium">Failed to load dashboard data</p>
        <p className="text-sm text-muted-foreground mt-1">Please try refreshing the page.</p>
      </div>
    );
  }

  const japaneseTrackName = trackNameForLanguage(curriculum, 'ja');
  const chineseTrackName = trackNameForLanguage(curriculum, 'zh');

  return (
    <>
      {/* Progress cards */}
      <div className="grid gap-6 md:grid-cols-2">
        <ProgressCard language="ja" stats={summary.japanese} trackName={japaneseTrackName} />
        <ProgressCard language="zh" stats={summary.chinese} trackName={chineseTrackName} />
      </div>

      {/* 12-week activity heatmap + streak */}
      <ActivityHeatmap />

      {/* Continue Learning */}
      <ContinueLearningCard nextLesson={nextLesson} />

      {/* Today's Review */}
      <ReviewCard dueCount={summary.reviewDue} />

      {/* Recently Practiced - would need a separate query for this */}
      <RecentlyPracticedRow entries={[]} />
    </>
  );
}

/**
 * Dashboard for guest users (local IndexedDB stats).
 */
function GuestDashboard() {
  const { stats, nextLesson, isLoading, isError } = useGuestDashboardData();

  if (isLoading) {
    return <DashboardSkeleton />;
  }

  if (isError) {
    return (
      <div className="rounded-lg border border-destructive/50 bg-destructive/10 p-6 text-center">
        <p className="text-destructive font-medium">Failed to load dashboard data</p>
        <p className="text-sm text-muted-foreground mt-1">Please try refreshing the page.</p>
      </div>
    );
  }

  return (
    <>
      {/* Progress cards */}
      <div className="grid gap-6 md:grid-cols-2">
        <ProgressCard language="ja" stats={stats.japanese} />
        <ProgressCard language="zh" stats={stats.chinese} />
      </div>

      {/* 12-week activity heatmap + streak */}
      <ActivityHeatmap />

      {/* Continue Learning */}
      <ContinueLearningCard nextLesson={nextLesson} />

      {/* Today's Review */}
      <ReviewCard dueCount={stats.reviewDue} />

      {/* Recently Practiced */}
      <RecentlyPracticedRow entries={stats.recentlyPracticed} />
    </>
  );
}
