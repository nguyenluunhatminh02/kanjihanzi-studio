'use client';

/**
 * Site header shell (PRD section 8.2).
 * Desktop: dropdown main nav + auth-aware account control.
 * Mobile: hamburger opens the focus-trapped drawer (MobileNav).
 * Skip link is rendered first so keyboard users can reach main content.
 */

import Link from 'next/link';
import { useCallback, useRef, useState } from 'react';
import { DesktopNav } from './DesktopNav';
import { MobileNav } from './MobileNav';
import { UserMenu } from './UserMenu';
import { SkipLink } from './SkipLink';

export function Header() {
  const [mobileOpen, setMobileOpen] = useState(false);
  const toggleRef = useRef<HTMLButtonElement>(null);
  const closeMobile = useCallback(() => setMobileOpen(false), []);

  return (
    <>
      <SkipLink />
      <header className="sticky top-0 z-50 w-full border-b bg-background/95 backdrop-blur supports-[backdrop-filter]:bg-background/60">
        <div className="container mx-auto flex h-16 items-center px-4">
          <Link
            href="/"
            className="mr-4 flex items-center space-x-2 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 focus-visible:ring-offset-background rounded-sm"
          >
            <span className="text-xl font-bold tracking-tight">KanjiHanzi</span>
            <span className="sr-only">Home</span>
          </Link>

          <DesktopNav className="flex-1" />

          <div className="ml-auto flex items-center gap-2 md:ml-4">
            <UserMenu className="hidden md:flex" />

            <button
              ref={toggleRef}
              type="button"
              className="inline-flex h-10 w-10 items-center justify-center rounded-md text-foreground hover:bg-accent focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 focus-visible:ring-offset-background md:hidden"
              aria-expanded={mobileOpen}
              aria-controls="mobile-nav-drawer"
              aria-label={mobileOpen ? 'Close menu' : 'Open menu'}
              onClick={() => setMobileOpen((open) => !open)}
            >
              <svg
                aria-hidden="true"
                className="h-6 w-6"
                fill="none"
                stroke="currentColor"
                viewBox="0 0 24 24"
              >
                {mobileOpen ? (
                  <path
                    strokeLinecap="round"
                    strokeLinejoin="round"
                    strokeWidth={2}
                    d="M6 18L18 6M6 6l12 12"
                  />
                ) : (
                  <path
                    strokeLinecap="round"
                    strokeLinejoin="round"
                    strokeWidth={2}
                    d="M4 6h16M4 12h16M4 18h16"
                  />
                )}
              </svg>
            </button>
          </div>
        </div>

      </header>

      {/* Rendered outside <header> so backdrop-blur does not create a
          containing block that breaks the drawer's fixed positioning. */}
      <MobileNav isOpen={mobileOpen} onClose={closeMobile} toggleRef={toggleRef} />
    </>
  );
}
