'use client';

/**
 * Profile and settings page (PRD section 8.3 Account > Profile/Settings,
 * epic E06-06). Requires an authenticated session; guests are redirected
 * to /login with a return URL by ProtectedRoute.
 */

import { ProtectedRoute } from '@/features/auth/protected-route';
import { useSession } from '@/features/auth/useSession';
import {
  AccountInfo,
  DataExportSection,
  DeleteAccountSection,
  PreferencesForm,
  ProfileForm,
} from '@/features/auth/profile';
import { Button } from '@/components/ui/button';
import { Separator } from '@/components/ui/separator';
import { Skeleton } from '@/components/ui/skeleton';

export default function ProfilePage() {
  return (
    <ProtectedRoute>
      <ProfileContent />
    </ProtectedRoute>
  );
}

function ProfileContent() {
  const { user, isLoading, logout } = useSession();

  if (isLoading || !user) {
    return (
      <div className="container mx-auto max-w-3xl px-4 py-16">
        <Skeleton className="h-9 w-48" />
        <Skeleton className="mt-8 h-56 w-full rounded-xl" />
        <Skeleton className="mt-6 h-64 w-full rounded-xl" />
      </div>
    );
  }

  return (
    <div className="container mx-auto max-w-3xl px-4 py-16">
      <div className="flex flex-wrap items-start justify-between gap-4">
        <div>
          <h1 className="text-3xl font-bold tracking-tight sm:text-4xl">
            Profile &amp; Settings
          </h1>
          <p className="mt-2 text-muted-foreground">
            Manage your display name, learning preferences and account data.
          </p>
        </div>
        <Button
          variant="outline"
          onClick={() => {
            void logout();
          }}
        >
          Log out
        </Button>
      </div>

      <Separator className="my-8" />

      <div className="space-y-6">
        <AccountInfo profile={user} />
        <ProfileForm profile={user} />
        <PreferencesForm profile={user} />
        <DataExportSection />
        <DeleteAccountSection />
      </div>
    </div>
  );
}
