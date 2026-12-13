'use client';

import { useEffect, type ReactNode } from 'react';
import { useRouter, usePathname } from 'next/navigation';
import { useSession } from '@/features/auth/useSession';
import { Skeleton } from '@/components/ui/skeleton';

interface AdminGuardProps {
  children: ReactNode;
}

/**
 * Client-side admin gate for the /admin route group (PRD sections 22.2, 30.9 E09-01).
 *
 * Uses the same session hook as the rest of the app (`useSession` → GET /users/me).
 * - Loading: skeleton placeholder (no flash of content).
 * - Unauthenticated: redirect to /login with returnUrl so the user can come back.
 * - Authenticated non-admin: redirect to /dashboard (never renders admin chrome).
 *
 * This is a convenience UX gate only — every privileged API endpoint must
 * re-check the ADMIN role server-side (AdminGuard on NestJS controllers).
 */
export function AdminGuard({ children }: AdminGuardProps) {
  const router = useRouter();
  const pathname = usePathname();
  const { user, isLoading, isAuthenticated } = useSession();

  const isUnauthenticated = !isLoading && !isAuthenticated;
  const isForbidden = !isLoading && isAuthenticated && user?.role !== 'ADMIN';

  useEffect(() => {
    if (isLoading) return;
    if (isUnauthenticated) {
      const returnUrl = encodeURIComponent(pathname);
      router.replace(`/login?returnUrl=${returnUrl}`);
      return;
    }
    if (isForbidden) {
      router.replace('/dashboard');
    }
  }, [isLoading, isUnauthenticated, isForbidden, router, pathname]);

  if (isLoading) {
    return (
      <div
        className="flex min-h-[60vh] items-center justify-center"
        role="status"
        aria-label="Checking admin access"
      >
        <div className="w-full max-w-md space-y-4">
          <Skeleton className="h-8 w-40" />
          <Skeleton className="h-4 w-full" />
          <Skeleton className="h-4 w-3/4" />
        </div>
      </div>
    );
  }

  if (isUnauthenticated || isForbidden) {
    // Redirect is in flight; render nothing to avoid flashing admin chrome.
    return null;
  }

  return <>{children}</>;
}
