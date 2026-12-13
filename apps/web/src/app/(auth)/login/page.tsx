'use client';

import { useState, useEffect, useRef, Suspense } from 'react';
import { useRouter, useSearchParams } from 'next/navigation';
import Link from 'next/link';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { useQueryClient } from '@tanstack/react-query';
import { loginRequestSchema, type LoginRequestInput, type ApiError } from '@kanjihanzi/shared';
import { loginUser } from '@/features/auth/api';
import { SESSION_QUERY_KEY } from '@/features/auth/useSession';
import { Button, Input, Label, Card, CardContent } from '@/components/ui';
import { ApiClientError } from '@/lib/api/client';

/**
 * useSearchParams() requires a Suspense boundary during static prerender;
 * the form itself is client-rendered once the boundary resolves.
 */
export default function LoginPage() {
  return (
    <Suspense
      fallback={
        <div className="container mx-auto flex min-h-[60vh] items-center justify-center px-4 py-16">
          <p className="text-sm text-muted-foreground">Loading…</p>
        </div>
      }
    >
      <LoginForm />
    </Suspense>
  );
}

function LoginForm() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const queryClient = useQueryClient();
  const [submitError, setSubmitError] = useState<string | null>(null);
  const [fieldErrors, setFieldErrors] = useState<Record<string, string>>({});
  const [isSubmitting, setIsSubmitting] = useState(false);
  const emailInputRef = useRef<HTMLInputElement>(null);

  const returnUrl = searchParams.get('returnUrl') || '/dashboard';

  const {
    register,
    handleSubmit,
    formState: { errors },
    setError: setFormError,
  } = useForm<LoginRequestInput>({
    resolver: zodResolver(loginRequestSchema),
  });

  // Focus email input on mount
  useEffect(() => {
    emailInputRef.current?.focus();
  }, []);

  const onSubmit = async (data: LoginRequestInput) => {
    setIsSubmitting(true);
    setSubmitError(null);
    setFieldErrors({});

    try {
      await loginUser(data);

      // Invalidate session query to trigger refetch
      queryClient.invalidateQueries({ queryKey: SESSION_QUERY_KEY });

      // Redirect to intended page
      router.push(returnUrl);
    } catch (error) {
      if (error instanceof ApiClientError) {
        // Handle API error envelope
        const apiError = error as ApiClientError;

        if (apiError.details && typeof apiError.details === 'object') {
          // Field-level errors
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

        setSubmitError(apiError.message || 'Login failed. Please try again.');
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
          <h1 className="mb-2 text-3xl font-bold">Login</h1>
          <p className="mb-6 text-sm text-muted-foreground">
            Welcome back! Sign in to continue learning.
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
                autoComplete="current-password"
                aria-invalid={!!errors.password || !!fieldErrors.password}
                aria-describedby={
                  errors.password
                    ? 'password-error'
                    : fieldErrors.password
                      ? 'password-api-error'
                      : undefined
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
            </div>

            <Button type="submit" className="w-full" loading={isSubmitting}>
              Login
            </Button>
          </form>

          <p className="mt-6 text-center text-sm text-muted-foreground">
            Don&apos;t have an account?{' '}
            <Link
              href={`/register${returnUrl !== '/dashboard' ? `?returnUrl=${encodeURIComponent(returnUrl)}` : ''}`}
              className="font-medium text-primary hover:underline"
            >
              Sign up
            </Link>
          </p>
        </CardContent>
      </Card>
    </div>
  );
}
