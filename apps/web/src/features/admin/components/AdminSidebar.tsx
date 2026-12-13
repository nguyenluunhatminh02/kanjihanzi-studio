'use client';
import Link from 'next/link';
import { usePathname } from 'next/navigation';
export interface AdminNavItem {
  href: string;
  label: string;
  description: string;
  /** Inline SVG path data for a 24x24 stroke icon (lucide-style). */
  icon: string;
}
/**
 * Admin sidebar navigation (PRD section 8.1 route tree + task sidebar spec).
 * Paths are stable opaque routes; content pages are filled by admin feature agents.
 */
export const ADMIN_NAV_ITEMS: AdminNavItem[] = [
  {
    href: '/admin',
    label: 'Overview',
    description: 'Admin dashboard summary',
    icon: 'M3 9.5 12 3l9 6.5V20a1 1 0 0 1-1 1h-5v-6H9v6H4a1 1 0 0 1-1-1V9.5Z',
  },
  {
    href: '/admin/characters',
    label: 'Characters',
    description: 'Character metadata and readings',
    icon: 'M4 5a2 2 0 0 1 2-2h12a2 2 0 0 1 2 2v14l-8-4-8 4V5Z',
  },
  {
    href: '/admin/lessons',
    label: 'Lessons',
    description: 'Tracks, levels and lesson curriculum',
    icon: 'M4 6h16M4 12h16M4 18h10',
  },
  {
    href: '/admin/stroke-data',
    label: 'Stroke Data',
    description: 'Import, validate and publish stroke assets',
    icon: 'M12 3c-2 4-6 6-6 10a6 6 0 0 0 12 0c0-4-4-6-6-10Z',
  },
  {
    href: '/admin/users',
    label: 'Users',
    description: 'User accounts and roles',
    icon: 'M16 21v-2a4 4 0 0 0-4-4H6a4 4 0 0 0-4 4v2M9 11a4 4 0 1 0 0-8 4 4 0 0 0 0 8ZM22 21v-2a4 4 0 0 0-3-3.87M16 3.13a4 4 0 0 1 0 7.75',
  },
  {
    href: '/admin/analytics',
    label: 'Analytics',
    description: 'Product and learning metrics',
    icon: 'M3 3v18h18M7 14v4M12 10v8M17 6v12',
  },
  {
    href: '/admin/audit',
    label: 'Audit',
    description: 'Admin action audit log',
    icon: 'M9 11l3 3L22 4M21 12v7a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h11',
  },
];
function NavIcon({ path }: { path: string }) {
  return (
    <svg
      xmlns="http://www.w3.org/2000/svg"
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.75"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
      className="h-4 w-4 shrink-0"
    >
      <path d={path} />
    </svg>
  );
}
function isActive(pathname: string, href: string): boolean {
  if (href === '/admin') return pathname === '/admin';
  return pathname === href || pathname.startsWith(`${href}/`);
}
interface AdminSidebarProps {
  onNavigate?: () => void;
}
/**
 * Sidebar navigation for the admin area.
 * Renders as a vertical list on desktop and a collapsible list on mobile
 * (parent layout controls visibility via onNavigate).
 */
export function AdminSidebar({ onNavigate }: AdminSidebarProps) {
  const pathname = usePathname();
  return (
    <nav aria-label="Admin navigation" className="flex flex-col gap-1 p-2">
      {ADMIN_NAV_ITEMS.map((item) => {
        const active = isActive(pathname, item.href);
        return (
          <Link
            key={item.href}
            href={item.href}
            onClick={onNavigate}
            aria-current={active ? 'page' : undefined}
            className={`flex items-start gap-3 rounded-md px-3 py-2 text-sm transition-colors ${
              active
                ? 'bg-primary/10 font-medium text-primary'
                : 'text-muted-foreground hover:bg-accent hover:text-accent-foreground'
            }`}
          >
            <span className="mt-0.5">
              <NavIcon path={item.icon} />
            </span>
            <span className="flex min-w-0 flex-col">
              <span className="truncate">{item.label}</span>
              <span
                className={`truncate text-xs ${
                  active ? 'text-primary/70' : 'text-muted-foreground/70'
                }`}
              >
                {item.description}
              </span>
            </span>
          </Link>
        );
      })}
    </nav>
  );
}
