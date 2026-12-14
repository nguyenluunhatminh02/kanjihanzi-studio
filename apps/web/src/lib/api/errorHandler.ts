import { ApiClientError } from './client';

export function mapApiErrorToToast(error: unknown): {
  title: string;
  description: string;
  variant?: 'default' | 'destructive';
} {
  if (error instanceof ApiClientError) {
    const errorMessages: Record<string, { title: string; description: string }> = {
      VALIDATION_ERROR: {
        title: 'Validation Error',
        description: error.details
          ? error.details
              .map((d) => d.message)
              .filter(Boolean)
              .join(', ')
          : error.message,
      },
      UNAUTHORIZED: {
        title: 'Unauthorized',
        description: 'Please log in to continue.',
      },
      FORBIDDEN: {
        title: 'Access Denied',
        description: 'You do not have permission to perform this action.',
      },
      NOT_FOUND: {
        title: 'Not Found',
        description: error.message || 'The requested resource was not found.',
      },
      CONFLICT: {
        title: 'Conflict',
        description: error.message || 'A conflict occurred with the current state.',
      },
      RATE_LIMITED: {
        title: 'Too Many Requests',
        description: 'Please wait a moment before trying again.',
      },
      EMAIL_ALREADY_REGISTERED: {
        title: 'Email Already Registered',
        description: 'An account with this email already exists.',
      },
      INVALID_CREDENTIALS: {
        title: 'Invalid Credentials',
        description: 'The email or password you entered is incorrect.',
      },
      SESSION_EXPIRED: {
        title: 'Session Expired',
        description: 'Your session has expired. Please log in again.',
      },
      CHARACTER_NOT_FOUND: {
        title: 'Character Not Found',
        description: 'The requested character could not be found.',
      },
      LESSON_NOT_FOUND: {
        title: 'Lesson Not Found',
        description: 'The requested lesson could not be found.',
      },
      IDEMPOTENCY_KEY_REUSED: {
        title: 'Duplicate Request',
        description: 'This action has already been submitted.',
      },
    };

    if (error.code && errorMessages[error.code]) {
      return {
        ...errorMessages[error.code],
        variant: 'destructive',
      };
    }

    if (error.statusCode >= 500) {
      return {
        title: 'Server Error',
        description: 'An unexpected error occurred. Please try again later.',
        variant: 'destructive',
      };
    }

    if (error.statusCode >= 400) {
      return {
        title: 'Request Error',
        description: error.message || 'An error occurred with your request.',
        variant: 'destructive',
      };
    }

    return {
      title: 'Error',
      description: error.message || 'An unexpected error occurred.',
      variant: 'destructive',
    };
  }

  if (error instanceof Error) {
    return {
      title: 'Error',
      description: error.message,
      variant: 'destructive',
    };
  }

  return {
    title: 'Error',
    description: 'An unexpected error occurred.',
    variant: 'destructive',
  };
}
