/**
 * Site footer (PRD section 8.2 secondary links).
 * Uses Next Link for client-side navigation and plain anchors for externals.
 */

import Link from 'next/link';

const productLinks = [
  { label: 'Learn Japanese', href: '/learn/japanese' },
  { label: 'Learn Chinese', href: '/learn/chinese' },
  { label: 'Character Dictionary', href: '/characters' },
  { label: 'Radicals', href: '/radicals' },
  { label: 'Pricing', href: '/pricing' },
] as const;

const practiceLinks = [
  { label: 'Writing Practice', href: '/practice' },
  { label: 'Sentence Practice', href: '/practice/sentence' },
  { label: 'Review Queue', href: '/review' },
  { label: 'Dashboard', href: '/dashboard' },
  { label: 'Profile', href: '/profile' },
] as const;

const legalLinks = [
  { label: 'Privacy', href: '/privacy' },
  { label: 'Terms', href: '/terms' },
] as const;

function LinkList({
  title,
  links,
}: {
  title: string;
  links: ReadonlyArray<{ label: string; href: string }>;
}) {
  return (
    <div>
      <h2 className="mb-3 text-sm font-semibold">{title}</h2>
      <ul className="space-y-2 text-sm text-muted-foreground">
        {links.map((link) => (
          <li key={link.href}>
            <Link
              href={link.href}
              className="transition-colors hover:text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring rounded-sm"
            >
              {link.label}
            </Link>
          </li>
        ))}
      </ul>
    </div>
  );
}

export function Footer() {
  return (
    <footer className="border-t bg-background">
      <div className="container mx-auto px-4 py-10">
        <div className="grid gap-8 sm:grid-cols-2 md:grid-cols-4">
          <div>
            <p className="mb-3 text-sm font-semibold">KanjiHanzi Studio</p>
            <p className="text-sm text-muted-foreground">
              Deliberate character-writing practice for Japanese Kanji and Chinese Hanzi.
            </p>
          </div>
          <LinkList title="Learn" links={productLinks} />
          <LinkList title="Practice" links={practiceLinks} />
          <LinkList title="Legal" links={legalLinks} />
        </div>
        <p className="mt-10 border-t pt-6 text-center text-sm text-muted-foreground">
          &copy; {new Date().getFullYear()} KanjiHanzi Studio. All rights reserved.
        </p>
      </div>
    </footer>
  );
}
