import Link from 'next/link';
import { CharacterWatermark, GridPaper, InkBrushStroke, InkSeal } from './decorations';

/**
 * Hero section — "Master Every Stroke".
 * One-screen product pitch with a guest-first primary CTA.
 */
export function Hero() {
  return (
    <section className="relative overflow-hidden border-b bg-[#faf8f3] dark:bg-background dark:border-border">
      <GridPaper />
      <CharacterWatermark
        character="書"
        className="absolute -right-8 top-1/2 hidden -translate-y-1/2 text-[28rem] opacity-[0.04] lg:block xl:text-[34rem]"
      />
      <CharacterWatermark
        character="字"
        className="absolute -left-6 bottom-0 hidden text-[16rem] opacity-[0.05] md:block lg:text-[20rem]"
      />

      <div className="relative mx-auto flex min-h-[78vh] max-w-6xl flex-col justify-center px-4 py-20 sm:px-6 lg:px-8 lg:py-28">
        <div className="max-w-3xl">
          <div className="mb-6 flex items-center gap-3">
            <InkSeal className="h-10 w-10 shrink-0" />
            <span className="text-xs font-semibold uppercase tracking-[0.22em] text-[#1a1a1a]/60">
              Japanese Kanji · Chinese Hanzi
            </span>
          </div>

          <h1 className="font-serif text-5xl font-semibold leading-[1.08] tracking-tight text-[#1a1a1a] dark:text-foreground sm:text-6xl lg:text-7xl">
            Master Every
            <span className="relative ml-3 inline-block">
              Stroke
              <InkBrushStroke className="absolute -bottom-2 left-0 h-5 w-full sm:-bottom-3 sm:h-6" />
            </span>
          </h1>

          <p className="mt-8 max-w-xl text-lg leading-relaxed text-[#1a1a1a]/70 dark:text-muted-foreground sm:text-xl">
            Learn Japanese Kanji and Chinese Hanzi from beginner to advanced. Watch stroke order,
            trace the reference, write from memory, and get clear stroke-level feedback — not a
            vague score.
          </p>

          <div className="mt-10 flex flex-col gap-3 sm:flex-row sm:items-center sm:gap-4">
            <Link
              href="/learn/japanese"
              className="inline-flex h-12 items-center justify-center whitespace-nowrap rounded-full bg-[#1a1a1a] px-8 text-base font-medium text-[#faf8f3] shadow-[0_10px_30px_-12px_rgba(26,26,26,0.55)] transition-colors hover:bg-[#1a1a1a]/90 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#1a1a1a] focus-visible:ring-offset-2 focus-visible:ring-offset-[#faf8f3] dark:bg-foreground dark:text-background dark:hover:bg-foreground/90 dark:focus-visible:ring-foreground dark:focus-visible:ring-offset-background"
            >
              Start Learning
            </Link>
            <Link
              href="#how-it-works"
              className="inline-flex h-12 items-center justify-center whitespace-nowrap rounded-full border border-[#1a1a1a]/20 bg-transparent px-8 text-base font-medium text-[#1a1a1a] transition-colors hover:border-[#1a1a1a]/40 hover:bg-[#1a1a1a]/5 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#1a1a1a] focus-visible:ring-offset-2 focus-visible:ring-offset-[#faf8f3] dark:border-border dark:text-foreground dark:hover:bg-accent dark:focus-visible:ring-foreground dark:focus-visible:ring-offset-background"
            >
              How it works
            </Link>
          </div>

          <p className="mt-6 text-sm text-[#1a1a1a]/55 dark:text-muted-foreground">
            Guest-first — no account needed to start practicing. Progress saves locally until you
            create one.
          </p>
        </div>
      </div>
    </section>
  );
}
