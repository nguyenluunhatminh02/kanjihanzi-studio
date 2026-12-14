'use client';

import { useQuery, useQueryClient } from '@tanstack/react-query';
import { getCurrentUser, logoutUser } from './api';
import type { UserProfile } from '@kanjihanzi/shared';
import { useRouter } from 'next/navigation';

/** Query key for the current user session. */
export const SESSION_QUERY_KEY = ['session', 'current'] as const;

/**
 * Hook to access the current authenticated user session.
 * Fetches /users/me and caches the result with TanStack Query.
 */
export function useSession() {
  const queryClient = useQueryClient();
  const router = useRouter();

  const {
    data: user,
    isLoading,
    error,
    refetch,
  } = useQuery<UserProfile | null, Error>({
    queryKey: SESSION_QUERY_KEY,
    queryFn: getCurrentUser,
    retry: false,
    refetchOnMount: false, // Don't refetch when component remounts
    refetchOnWindowFocus: false, // Don't refetch on window focus
    refetchOnReconnect: false, // Don't refetch on reconnect
    staleTime: 5 * 60 * 1000, // 5 minutes
    gcTime: 30 * 60 * 1000, // 30 minutes (formerly cacheTime)
  });

  const logout = async () => {
    try {
      await logoutUser();
    } finally {
      // Clear session cache regardless of API success
      queryClient.setQueryData(SESSION_QUERY_KEY, null);
      queryClient.invalidateQueries({ queryKey: SESSION_QUERY_KEY });
      router.push('/login');
    }
  };

  const isAuthenticated = !!user && !error;

  return {
    user,
    isLoading,
    error,
    isAuthenticated,
    logout,
    refetch,
  };
}
