/**
 * Product analytics DTOs (PRD sections 4.4, 25.3).
 * No PII, no raw handwriting traces.
 */

/** The 17 product analytics events from PRD section 4.4. */
export const ANALYTICS_EVENT_NAMES = [
  'language_selected',
  'track_selected',
  'level_opened',
  'lesson_started',
  'lesson_completed',
  'character_opened',
  'stroke_animation_played',
  'trace_started',
  'freehand_started',
  'writing_attempt_submitted',
  'writing_attempt_passed',
  'writing_attempt_failed',
  'hint_requested',
  'review_started',
  'review_completed',
  'guest_progress_synced',
  'user_registered',
] as const;

export type AnalyticsEventName = (typeof ANALYTICS_EVENT_NAMES)[number];

/** Single analytics event payload. */
export interface AnalyticsEventPayload {
  name: AnalyticsEventName;
  /** Pseudonymous client-generated identifier (PRD 25.3). */
  anonymousId?: string;
  /** ISO-8601 UTC timestamp of when the event occurred. */
  ts: string;
  /** Free-form, PII-free properties. */
  props?: Record<string, string | number | boolean>;
}

/** POST /analytics/events request body (batch). */
export interface PostAnalyticsEventsRequest {
  events: AnalyticsEventPayload[];
}

/** POST /analytics/events success response. */
export interface PostAnalyticsEventsResponse {
  accepted: number;
  rejected: number;
}

/** Daily bucket in summary response. */
export interface AnalyticsDailyBucket {
  date: string; // YYYY-MM-DD
  eventName: AnalyticsEventName;
  count: number;
}

/** GET /admin/analytics/summary response. */
export interface AnalyticsSummaryResponse {
  buckets: AnalyticsDailyBucket[];
  total: number;
}
