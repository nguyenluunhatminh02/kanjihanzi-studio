import { cn } from '@/lib/utils';

/**
 * Subtle squared-paper grid used as a page background layer.
 * Decorative only — hidden from assistive technology.
 */
export function GridPaper({ className }: { className?: string }) {
  return (
    <div
      aria-hidden="true"
      className={cn(
        'pointer-events-none absolute inset-0',
        'bg-[linear-gradient(to_right,rgba(26,26,26,0.07)_1px,transparent_1px),linear-gradient(to_bottom,rgba(26,26,26,0.07)_1px,transparent_1px)]',
        'bg-[size:28px_28px]',
        // Dark-mode grid uses a faint light line instead of an invisible dark one.
        'dark:bg-[linear-gradient(to_right,rgba(250,248,243,0.06)_1px,transparent_1px),linear-gradient(to_bottom,rgba(250,248,243,0.06)_1px,transparent_1px)]',
        className,
      )}
    />
  );
}

/**
 * Hand-drawn ink brush stroke used as a heading underline / accent.
 */
export function InkBrushStroke({ className }: { className?: string }) {
  return (
    <svg
      aria-hidden="true"
      viewBox="0 0 360 28"
      fill="none"
      className={cn('text-[#c23a2b]', className)}
    >
      <path
        d="M4 18C36 10 72 6 118 8C164 10 210 16 258 13C286 11.5 314 9 344 14C348 14.7 352 15.5 355 17C350 19 344 20 336 20C300 21 268 22 232 21C186 20 142 17 98 18C64 18.8 32 21 8 23C5 23.4 2 22 4 18Z"
        fill="currentColor"
        opacity="0.92"
      />
      <path
        d="M28 22C70 18 120 16 176 18C232 20 286 22 332 19"
        stroke="currentColor"
        strokeWidth="2.5"
        strokeLinecap="round"
        opacity="0.35"
      />
    </svg>
  );
}

/**
 * Small circular ink seal mark (hanko-inspired), decorative only.
 */
export function InkSeal({ className }: { className?: string }) {
  return (
    <svg
      aria-hidden="true"
      viewBox="0 0 64 64"
      fill="none"
      className={cn('text-[#c23a2b]', className)}
    >
      <rect
        x="3"
        y="3"
        width="58"
        height="58"
        rx="6"
        stroke="currentColor"
        strokeWidth="4"
        opacity="0.9"
      />
      <path
        d="M18 20H46M18 32H46M18 44H46M24 14V50M40 14V50"
        stroke="currentColor"
        strokeWidth="3"
        strokeLinecap="round"
        opacity="0.55"
      />
      <circle cx="32" cy="32" r="8" fill="currentColor" opacity="0.25" />
    </svg>
  );
}

/**
 * Faint oversized kanji/hanzi watermark for hero backgrounds.
 */
export function CharacterWatermark({
  character,
  className,
}: {
  character: string;
  className?: string;
}) {
  return (
    <span
      aria-hidden="true"
      className={cn(
        'pointer-events-none select-none font-serif leading-none text-[#1a1a1a] dark:text-foreground',
        className,
      )}
    >
      {character}
    </span>
  );
}
