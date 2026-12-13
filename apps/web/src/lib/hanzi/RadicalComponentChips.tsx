/**
 * Radical & component chips for the character detail page.
 *
 * Renders the primary radical (if known) and structural components as
 * clickable chips. Each chip links into the character dictionary filtered
 * by the chip glyph, so learners can navigate from a compound character
 * to its building blocks.
 *
 * Data sources (in priority order):
 * 1. `apiRadical` — the `radical` field from the API / DB.
 * 2. `getGlyphComponents(glyph)` — static map derived from seed datasets
 *    and KanjiVG (apps/web/src/lib/hanzi/components.ts).
 *
 * Scope: owned by the character detail page + apps/web/src/lib/hanzi/**.
 */

'use client';

import Link from 'next/link';
import { Badge } from '@/components/ui/badge';
import { getGlyphComponents } from '@/lib/hanzi/components';
import { cn } from '@/lib/utils';

interface RadicalComponentChipsProps {
  /** The character glyph (used to look up static components). */
  glyph: string;
  /** Radical from the API / DB — takes precedence over the static map. */
  apiRadical?: string | null;
  /** Optional className for the wrapping <section>. */
  className?: string;
}

/**
 * Build a dictionary search URL for a given component glyph.
 * Uses the free-text `q` param which matches glyph, meanings and readings.
 */
function componentHref(glyph: string): string {
  return `/characters?q=${encodeURIComponent(glyph)}`;
}

const chipBase =
  'inline-flex items-center gap-1.5 transition-colors hover:border-primary/50 hover:bg-accent hover:text-accent-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 focus-visible:ring-offset-background';

const radicalChip = 'border-primary/30 bg-primary/5 font-medium';
const componentChip = '';

export function RadicalComponentChips({
  glyph,
  apiRadical,
  className,
}: RadicalComponentChipsProps) {
  const staticData = getGlyphComponents(glyph);

  // Resolve radical: API wins, then static map.
  const radical = apiRadical || staticData?.radical;

  // Components from the static map, excluding the radical to avoid duplicates.
  const components = (staticData?.components ?? []).filter((c) => c !== radical);

  const hasAny = Boolean(radical) || components.length > 0;
  if (!hasAny) return null;

  return (
    <section aria-label="Radical and components" className={cn('space-y-3', className)}>
      <h3 className="text-sm font-medium text-muted-foreground">Decomposition</h3>
      <div className="flex flex-wrap items-center gap-2">
        {radical ? (
          <li className="list-none">
            <Link
              href={componentHref(radical)}
              className={cn(chipBase, radicalChip, 'rounded-full border px-3 py-1 text-sm')}
              title={`Browse characters with radical "${radical}"`}
            >
              <span aria-hidden="true" className="text-base font-serif leading-none">
                {radical}
              </span>
              <span className="text-xs text-muted-foreground">Radical</span>
            </Link>
          </li>
        ) : null}
        {components.map((comp) => (
          <li key={comp} className="list-none">
            <Link
              href={componentHref(comp)}
              className={cn(
                chipBase,
                componentChip,
                'rounded-full border border-border px-3 py-1 text-sm',
              )}
              title={`Look up component "${comp}"`}
            >
              <span aria-hidden="true" className="text-base font-serif leading-none">
                {comp}
              </span>
              <span className="text-xs text-muted-foreground">Component</span>
            </Link>
          </li>
        ))}
      </div>
    </section>
  );
}
