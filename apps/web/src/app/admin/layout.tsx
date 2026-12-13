'use client';

import { useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { AdminGuard } from '@/features/admin/auth';
import { AdminSidebar } from '@/features/admin/components/AdminSidebar';
import { useSession } from '@/features/auth/useSession';
import { Button, Badge } from '@/components/ui';

/**
 * Admin area shell (PRD section 8.1, epic E09).
 * Wraps every /admin page with the role guard, sidebar navigation and
 * a top bar showing the signed-in admin identity.
 */
export default function AdminLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <AdminGuard>
      <AdminShell>{children}</AdminShell>
    </AdminGuard>
  );
}

function AdminShell({ children }: { children: React.ReactNode }) {
  const router = useRouter();
  const { user, logout } = useSession();
  const [mobileNavOpen, setMobileNavOpen] = useState(false);

  const handleLogout = async () => {
    await logout();
    // useSession.logout() already pushes to /login; no extra navigation needed.
    router.refresh();
  };

  const closeMobileNav = () => setMobileNavOpen(false);

  return (
    <div className="flex min-h-[calc(100vh-4rem)] flex-col bg-muted/30">
      {/* Mobile top bar */}
      <div className="flex items-center justify-between border-b bg-background px-4 py-3 lg:hidden">
        <span className="text-sm font-semibold">Admin CMS</span>
        <Button
          type="button"
          variant="outline"
          size="sm"
          aria-expanded={mobileNavOpen}
          aria-controls="admin-mobile-nav"
          onClick={() => setMobileNavOpen((open) => !open)}
        >
          {mobileNavOpen ? 'Close menu' : 'Menu'}
        </Button>
      </div>
      {mobileNavOpen && (
        <div
          id="admin-mobile-nav"
          className="border-b bg-background lg:hidden"
        >
          <AdminSidebar onNavigate={closeMobileNav} />
        </div>
      )}

      <div className="flex flex-1 flex-col lg:flex-row">
        {/* Desktop sidebar */}
        <aside className="hidden w-60 shrink-0 border-r bg-background lg:block">
          <div className="sticky top-16 flex h-[calc(100vh-4rem)] flex-col">
            <div className="border-b px-4 py-4">
              <p className="text-xs font-medium uppercase tracking-wide text-muted-foreground">
                Admin CMS
              </p>
            </div>
            <div className="flex-1 overflow-y-auto">
              <AdminSidebar />
            </div>
          </div>
        </aside>

        <div className="flex min-w-0 flex-1 flex-col">
          {/* Top bar */}
          <header className="flex flex-wrap items-center justify-between gap-3 border-b bg-background px-4 py-3 sm:px-6">
            <div className="min-w-0">
              <h1 className="truncate text-sm font-semibold sm:text-base">
                KanjiHanzi Studio — Administration
              </h1>
              {user && (
                <p className="truncate text-xs text-muted-foreground">
                  Signed in as {user.displayName}
                </p>
              )}
            </div>
            <div className="flex items-center gap-2">
              {user && (
                <Badge variant="secondary" className="hidden sm:inline-flex">
                  {user.role}
                </Badge>
              )}
              <Link
                href="/"
                className="text-sm text-muted-foreground transition-colors hover:text-foreground"
              >
                View site
              </Link>
              <Button
                type="button"
                variant="outline"
                size="sm"
                onClick={handleLogout}
              >
                Sign out
              </Button>
            </div>
          </header>

          <main className="flex-1 p-4 sm:p-6">{children}</main>
        </div>
      </div>
    </div>
  );
}
