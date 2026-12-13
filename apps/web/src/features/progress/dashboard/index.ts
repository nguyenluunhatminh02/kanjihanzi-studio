/**
 * Dashboard feature (PRD section 10.2).
 *
 * Provides data hooks, pure computation functions, and UI components
 * for the learner dashboard showing progress, continue learning,
 * review queue, and recently practiced characters.
 */

// Types
export * from './types';

// Pure computation functions
export * from './stats';

// Data hooks
export * from './hooks';

// UI components
export { ProgressCard } from './components/ProgressCard';
export { ContinueLearningCard } from './components/ContinueLearningCard';
export { ReviewCard } from './components/ReviewCard';
export { RecentlyPracticedRow } from './components/RecentlyPracticedRow';
export { DashboardSkeleton } from './components/DashboardSkeleton';
export { ActivityHeatmap } from './components/ActivityHeatmap';
