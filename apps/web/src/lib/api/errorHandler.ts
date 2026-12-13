import { ApiClientError } from './client';

/**
 * Map API error to user-friendly toast message.
 * Returns { title, description } for toast notification.
 */
export function mapApiErrorToToast(error: unknown): {
  title: string;
  description: string;
  variant?: 'default' | 'destructive';
} {
  if (error instanceof ApiClientError) {
    // Map specific error codes to messages
    const errorMessages: Record<string, { title: string; description: string }> = {
      VALIDATION_ERROR: {
        title: 'Validation Error',
        description: error.details
          ? Object.values(error.details)
              .map((d) => {
                if (typeof d === 'string') return d;
                if (
                  typeof d === 'object' &&
                  d !== null &&
                  'message' in d &&
                  typeof (d as { message: unknown }).message === 'string'
                ) {
                  return (d as { message: string }).message;
                }
                return String(d ?? '');
              })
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

    // Try to match by error code first
    if (error.error && errorMessages[error.error]) {
      return {
        ...errorMessages[error.error],
        variant: 'destructive',
      };
    }

    // Fallback to status code mapping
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

    // Generic fallback
    return {
      title: 'Error',
      description: error.message || 'An unexpected error occurred.',
      variant: 'destructive',
    };
  }

  // Handle non-API errors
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

/**
 * Hook to use error handling with toast notifications.
 * Usage in components:
 *
 * const mutation = useLogin();
 * const { showErrorToast } = useApiErrorToast();
 *
 * mutation.mutate(data, {
 *   onError: (error) => showErrorToast(error),
 * });
 */
export function useApiErrorToast() {
  // This would integrate with your toast library (e.g., sonner, react-hot-toast)
  // For now, return a function that logs to console
  return {
    showErrorToast: (error: unknown) => {
      const toast = mapApiErrorToToast(error);
      console.error(`[${toast.title}] ${toast.description}`);
      // TODO: Integrate with actual toast library
      // toast.error(toast.description, { title: toast.title });
    },
  };
}
