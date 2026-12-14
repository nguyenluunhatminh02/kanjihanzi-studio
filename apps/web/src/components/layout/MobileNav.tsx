'use client';

/**
 * Mobile navigation drawer (PRD section 8.2).
 * Full-screen panel with a focus trap: Tab cycles inside the drawer while
 * open, Escape closes it, and focus returns to the toggle button.
 * Links expose aria-current when they match the active route.
 */

import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { useCallback, useEffect, useRef } from 'react';
import type { RefObject } from 'react';
import { useSession } from '@/features/auth/useSession';
import { cn } from '@/lib/utils';
import { mainNavSections, accountMenuItems, isPathActive, isSectionActive } from './nav-config';

const FOCUSABLE_SELECTOR =
  'a[href], button:not([disabled]), input:not([disabled]), select:not([disabled]), textarea:not([disabled]), [tabindex]:not([tabindex="-1"])';

interface MobileNavProps {
  isOpen: boolean;
  onClose: () => void;
  /** Set by the header so the toggle can receive focus back on close. */
  toggleRef?: React.RefObject<HTMLButtonElement | null>;
}

export function MobileNav({ isOpen, onClose, toggleRef }: MobileNavProps) {
  const pathname = usePathname();
  const drawerRef = useRef<HTMLDivElement>(null);
  const { user, isAuthenticated, logout } = useSession();

  // Keep the latest close callback without destabilising effects: the focus
  // trap and route-change effects must not re-run on every Header render.
  const onCloseRef = useRef(onClose);
  useEffect(() => {
    onCloseRef.current = onClose;
  }, [onClose]);

  const closeAndRestoreFocus = useCallback(() => {
    onCloseRef.current();
    toggleRef?.current?.focus();
  }, [toggleRef]);

  // Close when the route actually changes (navigation via a drawer link).
  // Tracking the previous pathname prevents the effect from firing when the
  // drawer opens — the old implementation closed the drawer immediately
  // because `isOpen` was in the dependency array.
  const prevPathnameRef = useRef(pathname);
  useEffect(() => {
    if (prevPathnameRef.current !== pathname) {
      prevPathnameRef.current = pathname;
      onCloseRef.current();
    }
  }, [pathname]);

  // Focus trap + Escape + body scroll lock while open.
  useEffect(() => {
    if (!isOpen) return;

    const drawer = drawerRef.current;
    const previouslyFocused = document.activeElement as HTMLElement | null;
    const { overflow } = document.body.style;
    document.body.style.overflow = 'hidden';

    // Move focus into the drawer.
    const focusables = drawer?.querySelectorAll<HTMLElement>(FOCUSABLE_SELECTOR);
    (focusables?.[0] ?? drawer)?.focus();

    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        event.preventDefault();
        closeAndRestoreFocus();
        return;
      }
      if (event.key !== 'Tab' || !drawer) return;

      const elements = Array.from(drawer.querySelectorAll<HTMLElement>(FOCUSABLE_SELECTOR)).filter(
        (el) => el.offsetParent !== null || el === document.activeElement,
      );
      if (elements.length === 0) {
        event.preventDefault();
        drawer.focus();
        return;
      }

      const first = elements[0];
      const last = elements[elements.length - 1];
      const active = document.activeElement;

      if (event.shiftKey && (active === first || !drawer.contains(active))) {
        event.preventDefault();
        last.focus();
      } else if (!event.shiftKey && (active === last || !drawer.contains(active))) {
        event.preventDefault();
        first.focus();
      }
    };

    document.addEventListener('keydown', onKeyDown, true);
    return () => {
      document.removeEventListener('keydown', onKeyDown, true);
      document.body.style.overflow = overflow;
    };
    // toggleRef and previouslyFocused are intentionally not deps: this trap
    // must mount exactly once per open, not re-run on parent re-renders.
  }, [isOpen, closeAndRestoreFocus]);

  // Auto-close when the viewport grows past md while the drawer is open,
  // otherwise an invisible trap (scroll lock + keydown listener) persists.
  useEffect(() => {
    if (!isOpen) return;
    const mq = window.matchMedia('(min-width: 768px)');
    if (!mq.matches) return;
    const onChange = (event: MediaQueryListEvent) => {
      if (event.matches) onCloseRef.current();
    };
    mq.addEventListener('change', onChange);
    return () => mq.removeEventListener('change', onChange);
  }, [isOpen]);

  if (!isOpen) return null;

  return (
    <>
      {/* Invisible overlay so clicking outside dismisses the drawer. */}
      <div
        className="fixed inset-0 z-40 bg-black/50 md:hidden"
        aria-hidden="true"
        onClick={closeAndRestoreFocus}
      />
      <div
        ref={drawerRef}
        id="mobile-nav-drawer"
        role="dialog"
        aria-modal="true"
        aria-label="Main menu"
        tabIndex={-1}
        className="fixed inset-x-0 top-16 z-50 max-h-[calc(100vh-4rem)] overflow-y-auto border-b bg-background shadow-lg md:hidden focus:outline-none"
      >
        <nav aria-label="Mobile main" className="flex flex-col gap-6 px-4 py-6">
          {mainNavSections.map((section) => {
            const sectionActive = isSectionActive(pathname, section);
            return (
              <div key={section.label}>
                <h2
                  className={cn(
                    'mb-2 text-xs font-semibold uppercase tracking-wide',
                    sectionActive ? 'text-foreground' : 'text-muted-foreground',
                  )}
                >
                  {section.label}
                </h2>
                <ul className="flex flex-col gap-1">
                  {section.children.map((child) => {
                    const active = isPathActive(pathname, child.href, child.exact);
                    return (
                      <li key={child.href}>
                        <Link
                          href={child.href}
                          aria-current={active ? 'page' : undefined}
                          onClick={onClose}
                          className={cn(
                            'block rounded-md px-3 py-2.5 text-sm font-medium transition-colors',
                            'focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring',
                            active
                              ? 'bg-accent text-accent-foreground'
                              : 'text-muted-foreground hover:bg-accent hover:text-accent-foreground',
                          )}
                        >
                          {child.label}
                        </Link>
                      </li>
                    );
                  })}
                </ul>
              </div>
            );
          })}

          <div className="border-t pt-4">
            <h2 className="mb-2 text-xs font-semibold uppercase tracking-wide text-muted-foreground">
              Account
            </h2>
            {isAuthenticated && user ? (
              <ul className="flex flex-col gap-1">
                {accountMenuItems.map((item) => {
                  const active = isPathActive(pathname, item.href, item.exact);
                  return (
                    <li key={item.href}>
                      <Link
                        href={item.href}
                        aria-current={active ? 'page' : undefined}
                        onClick={onClose}
                        className={cn(
                          'block rounded-md px-3 py-2.5 text-sm font-medium transition-colors',
                          'focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring',
                          active
                            ? 'bg-accent text-accent-foreground'
                            : 'text-muted-foreground hover:bg-accent hover:text-accent-foreground',
                        )}
                      >
                        {item.label}
                      </Link>
                    </li>
                  );
                })}
                <li>
                  <button
                    type="button"
                    onClick={() => {
                      onClose();
                      void logout();
                    }}
                    className="block w-full rounded-md px-3 py-2.5 text-left text-sm font-medium text-muted-foreground transition-colors hover:bg-accent hover:text-accent-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
                  >
                    Sign out
                  </button>
                </li>
              </ul>
            ) : (
              <ul className="flex flex-col gap-2">
                <li>
                  <Link
                    href="/login"
                    onClick={onClose}
                    className="block rounded-md border border-input px-3 py-2.5 text-center text-sm font-medium transition-colors hover:bg-accent focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
                  >
                    Login
                  </Link>
                </li>
                <li>
                  <Link
                    href="/register"
                    onClick={onClose}
                    className="block rounded-md bg-primary px-3 py-2.5 text-center text-sm font-medium text-primary-foreground transition-colors hover:bg-primary/90 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus:ring-offset-2 focus:ring-offset-background"
                  >
                    Sign Up
                  </Link>
                </li>
              </ul>
            )}
          </div>
        </nav>
      </div>
    </>
  );
}
