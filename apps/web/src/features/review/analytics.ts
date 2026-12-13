/**
 * Product analytics for the review flow (PRD section 4.4).
 *
 * Events fired here:
 * - review_started  — once when a review session begins
 * - review_completed — once per item after POST /review/complete succeeds
 *
 * TODO(analytics): route through a shared analytics client once an ingestion
 * endpoint exists (PRD section 25.3). Until then events are dispatched on
 * `window` as a CustomEvent and mirrored into `dataLayer` when present, so a
 * tag manager bridge can pick them up. Analytics must never block or break
 * the review flow, so every path is failure-safe.
 */

/** Review analytics event names from PRD section 4.4. */
export type ReviewAnalyticsEvent = "review_started" | "review_completed";

/** Properties attached to review analytics events. */
export type ReviewAnalyticsProperties = Record<string, string | number | boolean>;

/** Detail payload carried by the `kanjihanzi:analytics` CustomEvent. */
export interface ReviewAnalyticsDetail {
  event: ReviewAnalyticsEvent;
  properties: ReviewAnalyticsProperties;
  /** ISO-8601 UTC timestamp. */
  timestamp: string;
}

/** CustomEvent name other modules can listen to. */
export const REVIEW_ANALYTICS_EVENT = "kanjihanzi:analytics";

/**
 * Dispatch a review analytics event. Safe to call on the server (no-op)
 * and safe to call when listeners throw.
 */
export function trackReviewEvent(
  event: ReviewAnalyticsEvent,
  properties: ReviewAnalyticsProperties = {},
): void {
  if (typeof window === "undefined") return;

  try {
    const detail: ReviewAnalyticsDetail = {
      event,
      properties,
      timestamp: new Date().toISOString(),
    };

    window.dispatchEvent(
      new CustomEvent(REVIEW_ANALYTICS_EVENT, { detail }),
    );

    // Optional GTM-style bridge; only used when a dataLayer already exists.
    const legacyWindow = window as Window & { dataLayer?: unknown[] };
    if (Array.isArray(legacyWindow.dataLayer)) {
      legacyWindow.dataLayer.push({ ...properties, event });
    }
  } catch {
    // Analytics must never break the review flow.
  }
}

/** Fired once when a review session starts. */
export function trackReviewStarted(
  properties: ReviewAnalyticsProperties = {},
): void {
  trackReviewEvent("review_started", properties);
}

/** Fired after each successful POST /review/complete. */
export function trackReviewCompleted(
  properties: ReviewAnalyticsProperties = {},
): void {
  trackReviewEvent("review_completed", properties);
}
