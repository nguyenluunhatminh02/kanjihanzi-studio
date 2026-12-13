import { ApiClientError } from '@/lib/api/client';

/**
 * Extract field-level validation errors from an API failure.
 *
 * Supports:
 * - Shared envelope `details: ApiErrorDetail[]` (`{ field, message }`)
 * - Nest ValidationPipe record shape (`{ field: message | message[] }`)
 * - Fallback to a single `_` form-level message.
 *
 * Returns a map of dotted field paths (e.g. `readings.0.value`) to messages.
 */
export function extractFieldErrors(error: unknown): Record<string, string> {
  if (error instanceof ApiClientError) {
    const fieldErrors: Record<string, string> = {};
    const details = error.details as unknown;

    if (Array.isArray(details)) {
      for (const item of details) {
        if (item && typeof item === 'object' && 'message' in item) {
          const record = item as { field?: unknown; message: unknown };
          const field =
            typeof record.field === 'string' && record.field
              ? record.field
              : '_';
          if (!fieldErrors[field]) {
            fieldErrors[field] = String(record.message);
          }
        }
      }
    } else if (details && typeof details === 'object') {
      for (const [key, value] of Object.entries(
        details as Record<string, unknown>,
      )) {
        if (typeof value === 'string' && value) {
          fieldErrors[key] = value;
        } else if (Array.isArray(value)) {
          const joined = value
            .map((v) => (typeof v === 'string' ? v : String(v)))
            .filter(Boolean)
            .join(', ');
          if (joined) fieldErrors[key] = joined;
        } else if (
          value &&
          typeof value === 'object' &&
          'message' in value &&
          typeof (value as { message: unknown }).message === 'string'
        ) {
          fieldErrors[key] = (value as { message: string }).message;
        }
      }
    }

    // Nest ValidationPipe often returns message as a string[] on the error body.
    const rawMessage = (error as { message: unknown }).message;
    if (Array.isArray(rawMessage)) {
      const joined = rawMessage
        .map((m) => String(m))
        .filter(Boolean)
        .join('; ');
      if (joined && Object.keys(fieldErrors).length === 0) {
        fieldErrors['_'] = joined;
      }
    }

    if (Object.keys(fieldErrors).length === 0) {
      fieldErrors['_'] = error.message || 'Request failed';
    }
    return fieldErrors;
  }

  if (error instanceof Error) {
    return { _: error.message };
  }
  return { _: 'An unexpected error occurred' };
}

/** Flatten a Zod error into a dotted-path → message map. */
export function flattenZodErrors(
  issues: ReadonlyArray<{ path: PropertyKey[]; message: string }>,
): Record<string, string> {
  const fieldErrors: Record<string, string> = {};
  for (const issue of issues) {
    const key = issue.path.length > 0 ? issue.path.join('.') : '_';
    if (!fieldErrors[key]) {
      fieldErrors[key] = issue.message;
    }
  }
  return fieldErrors;
}
