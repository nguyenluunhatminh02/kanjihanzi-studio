'use client';

import { useSession } from './useSession';
import { useRouter, usePathname } from 'next/navigation';
import { useEffect } from 'react';
import { Skeleton } from '@/components/ui';

interface ProtectedRouteProps {
  children: React.ReactNode;
  /** Redirect to this path after login (defaults to current path). */
  redirectTo?: string;
  /** Require admin role. */
  requireAdmin?: boolean;
}

/**
 * Wrapper component that protects routes requiring authentication.
 * Redirects unauthenticated users to /login with a return URL.
 * Shows a loading skeleton while checking session.
 */
export function ProtectedRoute({
  children,
  redirectTo,
  requireAdmin = false,
}: ProtectedRouteProps) {
  const { user, isLoading, isAuthenticated } = useSession();
  const router = useRouter();
  const pathname = usePathname();

  useEffect(() => {
    if (!isLoading && !isAuthenticated) {
      const returnUrl = redirectTo || pathname;
      router.push(`/login?returnUrl=${encodeURIComponent(returnUrl)}`);
    }
  }, [isLoading, isAuthenticated, router, redirectTo, pathname]);

  useEffect(() => {
    if (!isLoading && requireAdmin && user && user.role !== 'ADMIN') {
      // Non-admin trying to access admin route
      router.push('/dashboard');
    }
  }, [isLoading, requireAdmin, user, router]);

  if (isLoading) {
    return (
      <div className="container mx-auto px-4 py-16">
        <Skeleton className="h-8 w-64" />
        <Skeleton className="mt-4 h-4 w-96" />
        <Skeleton className="mt-8 h-64 w-full" />
      </div>
    );
  }

  if (!isAuthenticated) {
    return null; // Redirecting
  }

  if (requireAdmin && user?.role !== 'ADMIN') {
    return null; // Redirecting
  }

  return <>{children}</>;
}
