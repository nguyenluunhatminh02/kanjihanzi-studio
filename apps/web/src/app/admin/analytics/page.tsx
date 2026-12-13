import type { Metadata } from 'next';
import { AnalyticsView } from './analytics-view';

export const metadata: Metadata = {
  title: 'Admin · Analytics',
};

/**
 * Admin analytics route (PRD 25.2–25.3).
 * Server component holds route metadata; the last-30-days event dashboard
 * (tiles + plain SVG bar charts for the 17 PRD 4.4 events) lives in the
 * client view component.
 */
export default function AdminAnalyticsPage() {
  return <AnalyticsView />;
}
