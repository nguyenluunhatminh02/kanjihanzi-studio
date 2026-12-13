/**
 * Main navigation configuration (PRD section 8.2).
 *
 * Desktop renders these sections as dropdown menus; the mobile drawer
 * flattens the same data into stacked groups. Keep this file free of
 * JSX so both renderers share a single source of truth.
 */

/** A single destination inside a nav section. */
export interface NavChild {
  label: string;
  href: string;
  /** When true the link is only "active" on an exact pathname match. */
  exact?: boolean;
}

/** A top-level nav section with child links opened in a dropdown. */
export interface NavSection {
  label: string;
  children: NavChild[];
}

/** PRD 8.2 — Learn / Explore / Practice / My Learning. */
export const mainNavSections: NavSection[] = [
  {
    label: 'Learn',
    children: [
      { label: 'Japanese', href: '/learn/japanese' },
      { label: 'Chinese', href: '/learn/chinese' },
    ],
  },
  {
    label: 'Explore',
    children: [
      { label: 'Character Dictionary', href: '/characters' },
      { label: 'Radicals', href: '/radicals' },
    ],
  },
  {
    label: 'Practice',
    children: [
      { label: 'Writing Practice', href: '/practice' },
      { label: 'Sentence Practice', href: '/practice/sentence' },
      { label: 'Review Queue', href: '/review' },
    ],
  },
  {
    label: 'My Learning',
    children: [{ label: 'Dashboard', href: '/dashboard', exact: true }],
  },
];

/** PRD 8.2 — Account items shown inside the authenticated avatar menu. */
export const accountMenuItems: NavChild[] = [
  { label: 'Profile', href: '/profile', exact: true },
  // TODO(account-settings): dedicated settings route owned by the account module.
  { label: 'Settings', href: '/settings' },
];

/**
 * Returns true when `pathname` should mark `href` as the current page.
 * Prefix matching keeps parent items active on nested routes
 * (e.g. /learn/japanese/n5 still highlights "Japanese").
 */
export function isPathActive(pathname: string, href: string, exact = false): boolean {
  if (href === '/') return pathname === '/';
  if (exact) return pathname === href;
  return pathname === href || pathname.startsWith(`${href}/`);
}

/** True when any child of a section is the current page. */
export function isSectionActive(pathname: string, section: NavSection): boolean {
  return section.children.some((child) => isPathActive(pathname, child.href, child.exact));
}
