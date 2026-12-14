import Link from 'next/link';
import { InkSeal } from './decorations';

const productLinks = [
  { href: '/learn', label: 'Learn' },
  { href: '/learn/japanese', label: 'Japanese track' },
  { href: '/learn/chinese', label: 'Chinese track' },
  { href: '/characters', label: 'Character dictionary' },
  { href: '/practice', label: 'Writing practice' },
  { href: '/practice/sentence', label: 'Sentence practice' },
] as const;

const accountLinks = [
  { href: '/dashboard', label: 'Dashboard' },
  { href: '/login', label: 'Login' },
  { href: '/register', label: 'Sign up' },
  { href: '/review', label: 'Review queue' },
] as const;

const resourceLinks = [
  { href: '/about', label: 'About' },
  { href: '/pricing', label: 'Pricing' },
  { href: '/privacy', label: 'Privacy' },
  { href: '/terms', label: 'Terms' },
  { href: '/contact', label: 'Contact' },
] as const;

/**
 * Marketing-site footer — ink-paper aesthetic, distinct from app chrome.
 */
export function MarketingFooter() {
  return (
    <footer className="border-t border-[#1a1a1a]/12 bg-[#f3efe6] dark:bg-background dark:border-border">
      <div className="mx-auto max-w-6xl px-4 py-14 sm:px-6 lg:px-8">
        <div className="grid gap-10 md:grid-cols-[1.4fr_1fr_1fr_1fr]">
          <div>
            <div className="flex items-center gap-3">
              <InkSeal className="h-9 w-9 shrink-0" />
              <span className="font-serif text-lg font-semibold tracking-tight text-[#1a1a1a] dark:text-foreground">
                KanjiHanzi Studio
              </span>
            </div>
            <p className="mt-4 max-w-xs text-sm leading-relaxed text-[#1a1a1a]/60 dark:text-muted-foreground">
              Deliberate character-writing practice for Japanese Kanji and Chinese Hanzi —
              guest-first, stroke-accurate, script-aware.
            </p>
          </div>

          <nav aria-label="Product">
            <h2 className="text-xs font-semibold uppercase tracking-[0.18em] text-[#1a1a1a]/45">
              Product
            </h2>
            <ul className="mt-4 space-y-2.5">
              {productLinks.map((link) => (
                <li key={link.href}>
                  <Link
                    href={link.href}
                    className="text-sm text-[#1a1a1a]/70 transition hover:text-[#1a1a1a] dark:text-muted-foreground dark:hover:text-foreground"
                  >
                    {link.label}
                  </Link>
                </li>
              ))}
            </ul>
          </nav>

          <nav aria-label="Account">
            <h2 className="text-xs font-semibold uppercase tracking-[0.18em] text-[#1a1a1a]/45">
              Account
            </h2>
            <ul className="mt-4 space-y-2.5">
              {accountLinks.map((link) => (
                <li key={link.href}>
                  <Link
                    href={link.href}
                    className="text-sm text-[#1a1a1a]/70 transition hover:text-[#1a1a1a] dark:text-muted-foreground dark:hover:text-foreground"
                  >
                    {link.label}
                  </Link>
                </li>
              ))}
            </ul>
          </nav>

          <nav aria-label="Resources">
            <h2 className="text-xs font-semibold uppercase tracking-[0.18em] text-[#1a1a1a]/45">
              Resources
            </h2>
            <ul className="mt-4 space-y-2.5">
              {resourceLinks.map((link) => (
                <li key={link.href}>
                  <Link
                    href={link.href}
                    className="text-sm text-[#1a1a1a]/70 transition hover:text-[#1a1a1a] dark:text-muted-foreground dark:hover:text-foreground"
                  >
                    {link.label}
                  </Link>
                </li>
              ))}
            </ul>
          </nav>
        </div>

        <div className="mt-12 flex flex-col gap-3 border-t border-[#1a1a1a]/10 pt-6 text-sm text-[#1a1a1a]/50 dark:border-border dark:text-muted-foreground sm:flex-row sm:items-center sm:justify-between">
          <p>© {new Date().getFullYear()} KanjiHanzi Studio. All rights reserved.</p>
          <p className="text-[#1a1a1a]/40">
            Stroke geometry evaluation — not an aesthetic handwriting judgment.
          </p>
        </div>
      </div>
    </footer>
  );
}
