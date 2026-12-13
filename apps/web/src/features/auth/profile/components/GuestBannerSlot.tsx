'use client';

/**
 * Guest-only wrapper for the register conversion banner.
 * Renders nothing once a session exists.
 */

import { useSession } from '@/features/auth/useSession';
import { GuestRegisterBanner } from '@/features/auth/profile';

export function GuestBannerSlot() {
  const { isAuthenticated, isLoading } = useSession();

  if (isLoading || isAuthenticated) {
    return null;
  }

  return <GuestRegisterBanner className="mb-8" />;
}
