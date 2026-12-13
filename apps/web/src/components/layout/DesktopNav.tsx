'use client';

/**
 * Desktop navigation with dropdown sections (PRD section 8.2).
 * Keyboard: Enter/Space toggles a section, Escape closes, Tab moves on.
 * Active sections and links expose aria-current for assistive tech.
 */

import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { useCallback, useEffect, useRef, useState } from 'react';
import { cn } from '@/lib/utils';
import {
  mainNavSections,
  isPathActive,
  isSectionActive,
  type NavSection,
} from './nav-config';

interface DesktopNavProps {
  className?: string;
}

export function DesktopNav({ className }: DesktopNavProps) {
  const pathname = usePathname();
  const [openSection, setOpenSection] = useState<string | null>(null);
  const navRef = useRef<HTMLElement>(null);
  const triggerRefs = useRef<Map<string, HTMLButtonElement>>(new Map());

  const close = useCallback(() => setOpenSection(null), []);

  // Close on outside pointer-down and on Escape.
  useEffect(() => {
    if (openSection === null) return;

    const onPointerDown = (event: MouseEvent) => {
      if (navRef.current && !navRef.current.contains(event.target as Node)) {
        close();
      }
    };
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        close();
        triggerRefs.current.get(openSection ?? '')?.focus();
      }
    };

    document.addEventListener('mousedown', onPointerDown);
    document.addEventListener('keydown', onKeyDown);
    return () => {
      document.removeEventListener('mousedown', onPointerDown);
      document.removeEventListener('keydown', onKeyDown);
    };
  }, [openSection, close]);

  // Close the open dropdown when the route changes.
  useEffect(() => {
    close();
  }, [pathname, close]);

  const toggleSection = (label: string) => {
    setOpenSection((current) => (current === label ? null : label));
  };

  return (
    <nav
      ref={navRef}
      aria-label="Main"
      className={cn('hidden flex-1 items-center gap-1 md:flex', className)}
    >
      {mainNavSections.map((section) => (
        <DesktopDropdown
          key={section.label}
          section={section}
          pathname={pathname}
          isOpen={openSection === section.label}
          onToggle={() => toggleSection(section.label)}
          onClose={close}
          buttonRef={(el) => {
            if (el) triggerRefs.current.set(section.label, el);
            else triggerRefs.current.delete(section.label);
          }}
        />
      ))}
    </nav>
  );
}

interface DesktopDropdownProps {
  section: NavSection;
  pathname: string;
  isOpen: boolean;
  onToggle: () => void;
  onClose: () => void;
  buttonRef: (el: HTMLButtonElement | null) => void;
}

function DesktopDropdown({
  section,
  pathname,
  isOpen,
  onToggle,
  onClose,
  buttonRef,
}: DesktopDropdownProps) {
  const sectionActive = isSectionActive(pathname, section);
  const menuId = `nav-menu-${section.label.toLowerCase().replace(/\s+/g, '-')}`;
  const itemRefs = useRef<HTMLAnchorElement[]>([]);

  // Move focus into the menu when it opens via keyboard.
  useEffect(() => {
    if (isOpen) {
      itemRefs.current[0]?.focus();
    }
  }, [isOpen]);

  const onMenuKeyDown = (event: React.KeyboardEvent<HTMLDivElement>) => {
    const items = itemRefs.current.filter(Boolean);
    const currentIndex = items.indexOf(document.activeElement as HTMLAnchorElement);

    if (event.key === 'Escape') {
      event.stopPropagation();
      onClose();
      return;
    }
    if (event.key === 'ArrowDown') {
      event.preventDefault();
      items[(currentIndex + 1) % items.length]?.focus();
      return;
    }
    if (event.key === 'ArrowUp') {
      event.preventDefault();
      items[(currentIndex - 1 + items.length) % items.length]?.focus();
      return;
    }
    if (event.key === 'Tab') {
      // Allow normal tab out; close when focus leaves the menu entirely.
      onClose();
    }
  };

  return (
    <div className="relative">
      <button
        ref={buttonRef}
        type="button"
        aria-haspopup="true"
        aria-expanded={isOpen}
        aria-controls={isOpen ? menuId : undefined}
        onClick={onToggle}
        className={cn(
          'inline-flex items-center gap-1 rounded-md px-3 py-2 text-sm font-medium transition-colors',
          'focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 focus-visible:ring-offset-background',
          sectionActive
            ? 'text-foreground'
            : 'text-muted-foreground hover:text-foreground',
        )}
      >
        {section.label}
        <svg
          aria-hidden="true"
          viewBox="0 0 20 20"
          fill="currentColor"
          className={cn(
            'h-3.5 w-3.5 transition-transform',
            isOpen && 'rotate-180',
          )}
        >
          <path
            fillRule="evenodd"
            d="M5.23 7.21a.75.75 0 011.06.02L10 11.168l3.71-3.938a.75.75 0 111.08 1.04l-4.25 4.5a.75.75 0 01-1.08 0l-4.25-4.5a.75.75 0 01.02-1.06z"
            clipRule="evenodd"
          />
        </svg>
        <span className="sr-only">
          {isOpen ? ' (menu open)' : ' (menu closed)'}
        </span>
      </button>

      {isOpen && (
        <div
          id={menuId}
          role="menu"
          aria-label={section.label}
          onKeyDown={onMenuKeyDown}
          className="absolute left-0 top-full z-50 mt-1 min-w-56 rounded-md border bg-popover p-1 shadow-md"
        >
          {section.children.map((child, index) => {
            const active = isPathActive(pathname, child.href, child.exact);
            return (
              <Link
                key={child.href}
                href={child.href}
                ref={(el) => {
                  if (el) itemRefs.current[index] = el;
                }}
                role="menuitem"
                aria-current={active ? 'page' : undefined}
                onClick={onClose}
                className={cn(
                  'block rounded-sm px-3 py-2 text-sm transition-colors',
                  'focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring',
                  active
                    ? 'bg-accent font-medium text-accent-foreground'
                    : 'text-muted-foreground hover:bg-accent hover:text-accent-foreground',
                )}
              >
                {child.label}
              </Link>
            );
          })}
        </div>
      )}
    </div>
  );
}
