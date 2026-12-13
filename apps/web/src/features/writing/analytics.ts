/**
 * Product analytics for the writing practice workspace (PRD section 4.4).
 *
 * Events fired here:
 * - character_opened           — once when the workspace loads a character
 * - stroke_animation_played    — each Replay
 * - trace_started              — each switch into Trace mode
 * - freehand_started           — each switch into Freehand mode
 * - hint_requested             — each Show Hint activation
 * - writing_attempt_submitted  — once per Submit
 * - writing_attempt_passed     — when evaluation result is PASSED
 * - writing_attempt_failed     — when evaluation result is not PASSED
 *
 * TODO(analytics): route through a shared analytics client once an ingestion
 * endpoint exists (PRD section 25.3). Until then events are dispatched on
 * `window` as a CustomEvent and mirrored into `dataLayer` when present, so a
 * tag manager bridge can pick them up. Analytics must never block or break
 * the practice flow, and must never carry PII or raw handwriting traces
 * (PRD section 4.4, 25.3).
 */

import type { AnalyticsEventName } from "@kanjihanzi/shared";

/** Writing-practice subset of the PRD section 4.4 event catalog. */
export type WritingAnalyticsEvent = Extract<
  AnalyticsEventName,
  | "character_opened"
  | "stroke_animation_played"
  | "trace_started"
  | "freehand_started"
  | "hint_requested"
  | "writing_attempt_submitted"
  | "writing_attempt_passed"
  | "writing_attempt_failed"
>;

/** PII-free properties attached to writing analytics events. */
export type WritingAnalyticsProperties = Record<
  string,
  string | number | boolean
>;

/** Detail payload carried on the `kanjihanzi:analytics` CustomEvent. */
export interface WritingAnalyticsDetail {
  event: WritingAnalyticsEvent;
  properties: WritingAnalyticsProperties;
  /** ISO-8601 UTC timestamp. */
  timestamp: string;
}

/** CustomEvent name other modules can listen to. */
export const WRITING_ANALYTICS_EVENT = "kanjihanzi:analytics";

/**
 * Dispatch a writing analytics event. Safe to call on the server (no-op)
 * and safe to call when listeners throw.
 */
export function trackWritingEvent(
  event: WritingAnalyticsEvent,
  properties: WritingAnalyticsProperties = {},
): void {
  if (typeof window === "undefined") return;

  try {
    const detail: WritingAnalyticsDetail = {
      event,
      properties,
      timestamp: new Date().toISOString(),
    };

    window.dispatchEvent(
      new CustomEvent(WRITING_ANALYTICS_EVENT, { detail }),
    );

    // Optional GTM-style bridge; only used when a dataLayer already exists.
    const legacyWindow = window as Window & { dataLayer?: unknown[] };
    if (Array.isArray(legacyWindow.dataLayer)) {
      legacyWindow.dataLayer.push({ ...properties, event });
    }
  } catch {
    // Analytics must never break the practice flow.
  }
}

/** Fired once when the practice workspace opens a character. */
export function trackCharacterOpened(
  properties: WritingAnalyticsProperties = {},
): void {
  trackWritingEvent("character_opened", properties);
}

/** Fired when the learner replays the reference animation. */
export function trackStrokeAnimationPlayed(
  properties: WritingAnalyticsProperties = {},
): void {
  trackWritingEvent("stroke_animation_played", properties);
}

/** Fired when Trace mode becomes active. */
export function trackTraceStarted(
  properties: WritingAnalyticsProperties = {},
): void {
  trackWritingEvent("trace_started", properties);
}

/** Fired when Freehand mode becomes active. */
export function trackFreehandStarted(
  properties: WritingAnalyticsProperties = {},
): void {
  trackWritingEvent("freehand_started", properties);
}

/** Fired when the learner asks for a hint. */
export function trackHintRequested(
  properties: WritingAnalyticsProperties = {},
): void {
  trackWritingEvent("hint_requested", properties);
}

/** Fired once per Submit (before the save network call). */
export function trackAttemptSubmitted(
  properties: WritingAnalyticsProperties = {},
): void {
  trackWritingEvent("writing_attempt_submitted", properties);
}

/** Fired when an attempt evaluates as PASSED. */
export function trackAttemptPassed(
  properties: WritingAnalyticsProperties = {},
): void {
  trackWritingEvent("writing_attempt_passed", properties);
}

/** Fired when an attempt evaluates as NEEDS_IMPROVEMENT or INCOMPLETE. */
export function trackAttemptFailed(
  properties: WritingAnalyticsProperties = {},
): void {
  trackWritingEvent("writing_attempt_failed", properties);
}
