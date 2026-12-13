'use client';

import { useState, useEffect, useRef, useMemo, Suspense } from 'react';
import { useRouter, useSearchParams } from 'next/navigation';
import Link from 'next/link';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { useQueryClient } from '@tanstack/react-query';
import {
  registerRequestSchema,
  type RegisterRequestInput,
  type ApiError,
} from '@kanjihanzi/shared';
import { registerUser } from '@/features/auth/api';
import { SESSION_QUERY_KEY } from '@/features/auth/useSession';
import { Button, Input, Label, Card, CardContent } from '@/components/ui';
import { ApiClientError } from '@/lib/api/client';
import { MergeConfirmationDialog, hasPendingSync } from '@/features/progress/guest';
import { usePendingSyncSummary, useSyncProgress } from '@/features/progress/guest/hooks';

/**
 * Calculate password strength score (0-4).
 * Returns an object with score and feedback messages.
 */
function calculatePasswordStrength(password: string): {
  score: number;
  feedback: string[];
} {
  const feedback: string[] = [];
  let score = 0;

  if (!password) {
    return { score: 0, feedback: [] };
  }

  // Length check
  if (password.length >= 8) score++;
  else feedback.push('At least 8 characters');

  // Lowercase
  if (/[a-z]/.test(password)) score++;
  else feedback.push('Add lowercase letters');

  // Uppercase
  if (/[A-Z]/.test(password)) score++;
  else feedback.push('Add uppercase letters');

  // Numbers
  if (/\d/.test(password)) score++;
  else feedback.push('Add numbers');

  // Special characters
  if (/[^A-Za-z0-9]/.test(password)) score++;
  else feedback.push('Add special characters');

  // Cap score at 4
  score = Math.min(score, 4);

  return { score, feedback };
}

const strengthLabels = ['', 'Weak', 'Fair', 'Good', 'Strong'];
const strengthColors = [
  'bg-muted',
  'bg-destructive',
  'bg-orange-500',
  'bg-yellow-500',
  'bg-green-500',
];

/**
 * useSearchParams() requires a Suspense boundary during static prerender;
 * the form itself is client-rendered once the boundary resolves.
 */
export default function RegisterPage() {
  return (
    <Suspense
      fallback={
        <div className="container mx-auto flex min-h-[60vh] items-center justify-center px-4 py-16">
          <p className="text-sm text-muted-foreground">Loading…</p>
        </div>
      }
    >
      <RegisterForm />
    </Suspense>
  );
}

function RegisterForm() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const queryClient = useQueryClient();
  const [submitError, setSubmitError] = useState<string | null>(null);
  const [fieldErrors, setFieldErrors] = useState<Record<string, string>>({});
  const [isSubmitting, setIsSubmitting] = useState(false);
  const emailInputRef = useRef<HTMLInputElement>(null);

  // Guest progress merge state (PRD 23.2)
  const [showMergeDialog, setShowMergeDialog] = useState(false);
  const { summary: pendingSummary, refresh: refreshPendingSummary } = usePendingSyncSummary();
  const { sync, isSyncing } = useSyncProgress();

  const returnUrl = searchParams.get('returnUrl') || '/dashboard';

  const {
    register,
    handleSubmit,
    watch,
    formState: { errors },
  } = useForm<RegisterRequestInput>({
    resolver: zodResolver(registerRequestSchema),
  });

  const passwordValue = watch('password', '');

  const passwordStrength = useMemo(() => calculatePasswordStrength(passwordValue), [passwordValue]);

  // Focus email input on mount
  useEffect(() => {
    emailInputRef.current?.focus();
  }, []);

  const onSubmit = async (data: RegisterRequestInput) => {
    setIsSubmitting(true);
    setSubmitError(null);
    setFieldErrors({});

    try {
      await registerUser(data);

      // Invalidate session query to trigger refetch
      queryClient.invalidateQueries({ queryKey: SESSION_QUERY_KEY });

      // Check for pending guest progress to merge (PRD 23.2)
      const hasPending = await hasPendingSync();
      if (hasPending) {
        await refreshPendingSummary();
        setShowMergeDialog(true);
      } else {
        router.push(returnUrl);
      }
    } catch (error) {
      if (error instanceof ApiClientError) {
        const apiError = error as ApiClientError;

        if (apiError.details && typeof apiError.details === 'object') {
          const details = apiError.details as Record<string, unknown>;
          if (Array.isArray(details.details)) {
            const fieldErrs: Record<string, string> = {};
            (details.details as Array<{ field?: string; message: string }>).forEach((err) => {
              if (err.field) {
                fieldErrs[err.field] = err.message;
              }
            });
            setFieldErrors(fieldErrs);
          }
        }

        setSubmitError(apiError.message || 'Registration failed. Please try again.');
      } else {
        setSubmitError('An unexpected error occurred. Please try again.');
      }
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <div className="container mx-auto flex min-h-[60vh] items-center justify-center px-4 py-16">
      <Card className="w-full max-w-md">
        <CardContent className="p-8">
          <h1 className="mb-2 text-3xl font-bold">Create Account</h1>
          <p className="mb-6 text-sm text-muted-foreground">
            Sign up to sync your progress across devices.
          </p>

          {submitError && (
            <div
              role="alert"
              aria-live="polite"
              className="mb-4 rounded-md border border-destructive/50 bg-destructive/10 p-3 text-sm text-destructive"
            >
              {submitError}
            </div>
          )}

          <form onSubmit={handleSubmit(onSubmit)} className="space-y-4" noValidate>
            <div className="space-y-2">
              <Label htmlFor="displayName">Display Name</Label>
              <Input
                id="displayName"
                type="text"
                autoComplete="name"
                aria-invalid={!!errors.displayName || !!fieldErrors.displayName}
                aria-describedby={
                  errors.displayName
                    ? 'displayName-error'
                    : fieldErrors.displayName
                      ? 'displayName-api-error'
                      : undefined
                }
                {...register('displayName')}
              />
              {errors.displayName && (
                <p id="displayName-error" className="text-sm text-destructive" role="alert">
                  {errors.displayName.message}
                </p>
              )}
              {fieldErrors.displayName && !errors.displayName && (
                <p id="displayName-api-error" className="text-sm text-destructive" role="alert">
                  {fieldErrors.displayName}
                </p>
              )}
            </div>

            <div className="space-y-2">
              <Label htmlFor="email">Email</Label>
              <Input
                id="email"
                type="email"
                autoComplete="email"
                aria-invalid={!!errors.email || !!fieldErrors.email}
                aria-describedby={
                  errors.email ? 'email-error' : fieldErrors.email ? 'email-api-error' : undefined
                }
                {...register('email')}
                ref={(e) => {
                  emailInputRef.current = e;
                  register('email').ref(e);
                }}
              />
              {errors.email && (
                <p id="email-error" className="text-sm text-destructive" role="alert">
                  {errors.email.message}
                </p>
              )}
              {fieldErrors.email && !errors.email && (
                <p id="email-api-error" className="text-sm text-destructive" role="alert">
                  {fieldErrors.email}
                </p>
              )}
            </div>

            <div className="space-y-2">
              <Label htmlFor="password">Password</Label>
              <Input
                id="password"
                type="password"
                autoComplete="new-password"
                aria-invalid={!!errors.password || !!fieldErrors.password}
                aria-describedby={
                  errors.password
                    ? 'password-error'
                    : fieldErrors.password
                      ? 'password-api-error'
                      : 'password-strength'
                }
                {...register('password')}
              />
              {errors.password && (
                <p id="password-error" className="text-sm text-destructive" role="alert">
                  {errors.password.message}
                </p>
              )}
              {fieldErrors.password && !errors.password && (
                <p id="password-api-error" className="text-sm text-destructive" role="alert">
                  {fieldErrors.password}
                </p>
              )}

              {/* Password strength indicator */}
              {passwordValue && (
                <div id="password-strength" className="space-y-1.5" aria-live="polite">
                  <div className="flex gap-1">
                    {[0, 1, 2, 3].map((i) => (
                      <div
                        key={i}
                        className={`h-1 flex-1 rounded-full transition-colors ${
                          i < passwordStrength.score
                            ? strengthColors[passwordStrength.score]
                            : 'bg-muted'
                        }`}
                      />
                    ))}
                  </div>
                  <p className="text-xs text-muted-foreground">
                    Strength:{' '}
                    <span className="font-medium">{strengthLabels[passwordStrength.score]}</span>
                  </p>
                  {passwordStrength.feedback.length > 0 && (
                    <ul className="text-xs text-muted-foreground">
                      {passwordStrength.feedback.map((item) => (
                        <li key={item}>• {item}</li>
                      ))}
                    </ul>
                  )}
                </div>
              )}
            </div>

            <Button type="submit" className="w-full" loading={isSubmitting}>
              Create Account
            </Button>
          </form>

          <p className="mt-6 text-center text-sm text-muted-foreground">
            Already have an account?{' '}
            <Link
              href={`/login${returnUrl !== '/dashboard' ? `?returnUrl=${encodeURIComponent(returnUrl)}` : ''}`}
              className="font-medium text-primary hover:underline"
            >
              Login
            </Link>
          </p>
        </CardContent>
      </Card>

      <MergeConfirmationDialog
        open={showMergeDialog}
        onOpenChange={(open) => {
          setShowMergeDialog(open);
          if (!open) {
            router.push(returnUrl);
          }
        }}
        summary={pendingSummary}
        isSyncing={isSyncing}
        onConfirm={async () => {
          try {
            await sync();
            setShowMergeDialog(false);
            router.push(returnUrl);
          } catch {
            setShowMergeDialog(false);
            router.push(returnUrl);
          }
        }}
        onDecline={() => {
          setShowMergeDialog(false);
          router.push(returnUrl);
        }}
      />
    </div>
  );
}
