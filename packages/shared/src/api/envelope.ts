/**
 * Standard API envelopes (PRD section 20.1).
 */

/**
 * Success envelope: every 2xx response body.
 * `meta` is optional; paginated lists use `page` at the top level instead.
 */
export interface ApiSuccess<TData> {
  data: TData;
  meta?: Record<string, unknown>;
}

/** Field-level validation detail (PRD section 20.1 error example). */
export interface ApiErrorDetail {
  field?: string;
  message: string;
}

/**
 * Error envelope returned for every non-2xx response (PRD section 20.1).
 */
export interface ApiError {
  statusCode: number;
  code: ApiErrorCode;
  message: string;
  details?: ApiErrorDetail[];
  /** ISO-8601 UTC timestamp. */
  timestamp: string;
  /** Request path, e.g. "/api/v1/practice/attempts". */
  path: string;
}

/**
 * Cursor pagination metadata (PRD section 20.10).
 * Returned as top-level `page` alongside `data`, not inside `meta`.
 */
export interface PageMeta {
  limit: number;
  /** Opaque cursor for the next page, or null when exhausted. */
  nextCursor: string | null;
}

/** Paginated list response shape: data array + page metadata. */
export interface PaginatedApiSuccess<TItem> {
  data: TItem[];
  page: PageMeta;
}

/** API base path used by both apps (PRD section 20.1). */
export const API_BASE_PATH = '/api/v1';

/** Version prefix for all REST routes. */
export const API_VERSION = 'v1';

/**
 * Machine-readable error codes carried in `ApiError.code`.
 * `VALIDATION_ERROR` is named explicitly in the PRD; the remaining codes
 * follow the PRD's "consistent errors" convention for HTTP semantics and
 * domain failures. Keep this list additive-only (PRD section 20.11).
 */
export type ApiErrorCode =
  // Generic HTTP-mapped codes
  | 'VALIDATION_ERROR'
  | 'UNAUTHORIZED'
  | 'FORBIDDEN'
  | 'NOT_FOUND'
  | 'CONFLICT'
  | 'RATE_LIMITED'
  | 'PAYLOAD_TOO_LARGE'
  | 'INTERNAL_ERROR'
  | 'SERVICE_UNAVAILABLE'
  // Auth / account
  | 'EMAIL_ALREADY_REGISTERED'
  | 'INVALID_CREDENTIALS'
  | 'SESSION_EXPIRED'
  | 'ACCOUNT_DISABLED'
  // Content
  | 'CHARACTER_NOT_FOUND'
  | 'LESSON_NOT_FOUND'
  | 'TRACK_NOT_FOUND'
  | 'CONTENT_NOT_PUBLISHED'
  | 'STROKE_DATA_NOT_FOUND'
  // Practice / progress
  | 'IDEMPOTENCY_KEY_REUSED'
  | 'ATTEMPT_NOT_FOUND'
  | 'INVALID_STROKE_RESULTS'
  | 'UNKNOWN_DATASET_VERSION'
  | 'SYNC_PAYLOAD_TOO_LARGE'
  | 'SYNC_BATCH_EMPTY'
  // Review
  | 'REVIEW_ITEM_NOT_FOUND'
  | 'INVALID_REVIEW_OUTCOME';

/** Type guard for the error envelope. */
export function isApiError(body: unknown): body is ApiError {
  if (typeof body !== 'object' || body === null) return false;
  const candidate = body as Partial<ApiError>;
  return (
    typeof candidate.statusCode === 'number' &&
    typeof candidate.code === 'string' &&
    typeof candidate.message === 'string' &&
    typeof candidate.timestamp === 'string' &&
    typeof candidate.path === 'string'
  );
}
