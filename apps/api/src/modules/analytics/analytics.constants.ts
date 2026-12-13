/**
 * Analytics module constants (PRD sections 4.4, 25.3).
 */

export const ANALYTICS_EVENT_NAMES_SET = new Set([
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
]);

/** Maximum events per batch request. */
export const MAX_EVENTS_PER_REQUEST = 100;

/** Maximum bytes for event properties JSON. */
export const MAX_PROPS_BYTES = 4096;

/** Maximum number of property keys per event. */
export const MAX_PROPS_KEYS = 32;

/** Maximum length for property key names. */
export const MAX_PROP_KEY_LENGTH = 64;

/** Maximum length for string property values. */
export const MAX_PROP_VALUE_LENGTH = 256;
