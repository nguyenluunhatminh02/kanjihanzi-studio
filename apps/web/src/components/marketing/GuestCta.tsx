import Link from 'next/link';
import {
  CharacterWatermark,
  InkBrushStroke,
  InkSeal,
} from './decorations';

/**
 * Guest-first conversion band — start practicing without an account,
 * then optionally create one to sync progress across devices.
 */
export function GuestCta() {
  return (
    <section
      id="start"
      aria-labelledby="guest-cta-heading"
      className="relative overflow-hidden bg-[#1a1a1a]"
    >
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-0 bg-[linear-gradient(to_right,rgba(250,248,243,0.04)_1px,transparent_1px),linear-gradient(to_bottom,rgba(250,248,243,0.04)_1px,transparent_1px)] bg-[size:28px_28px]"
      />
      <CharacterWatermark
        character="道"
        className="absolute -right-4 top-1/2 hidden -translate-y-1/2 text-[22rem] text-[#faf8f3] opacity-[0.04] lg:block"
      />

      <div className="relative mx-auto flex max-w-4xl flex-col items-center px-4 py-20 text-center sm:px-6 lg:px-8 lg:py-24">
        <InkSeal className="h-12 w-12 text-[#c23a2b]" />
        <h2
          id="guest-cta-heading"
          className="mt-6 font-serif text-3xl font-semibold tracking-tight text-[#faf8f3] sm:text-4xl lg:text-5xl"
        >
          Start writing in seconds
        </h2>
        <InkBrushStroke className="mt-4 h-5 w-40 text-[#c23a2b]" />
        <p className="mt-6 max-w-xl text-base leading-relaxed text-[#faf8f3]/70 sm:text-lg">
          No signup wall. Pick a language, open a lesson, and draw. Guest
          progress stays on your device — create an account later to sync across
          devices.
        </p>

        <div className="mt-10 flex flex-col gap-3 sm:flex-row sm:gap-4">
          <Link
            href="/learn/japanese"
            className="inline-flex h-12 items-center justify-center whitespace-nowrap rounded-full bg-[#faf8f3] px-8 text-base font-medium text-[#1a1a1a] shadow-[0_12px_40px_-16px_rgba(250,248,243,0.35)] transition-colors hover:bg-white/90 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#faf8f3] focus-visible:ring-offset-2 focus-visible:ring-offset-[#1a1a1a]"
          >
            Learn Japanese
          </Link>
          <Link
            href="/learn/chinese"
            className="inline-flex h-12 items-center justify-center whitespace-nowrap rounded-full border border-[#faf8f3]/30 bg-transparent px-8 text-base font-medium text-[#faf8f3] transition-colors hover:border-[#faf8f3]/55 hover:bg-[#faf8f3]/10 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#faf8f3] focus-visible:ring-offset-2 focus-visible:ring-offset-[#1a1a1a]"
          >
            Learn Chinese
          </Link>
        </div>

        <p className="mt-6 text-sm text-[#faf8f3]/50">
          Prefer an account?{' '}
          <Link
            href="/register"
            className="text-[#faf8f3]/85 underline decoration-[#c23a2b] underline-offset-4 hover:text-[#faf8f3]"
          >
            Create one
          </Link>{' '}
          anytime — your local progress can be merged after sign-in.
        </p>
      </div>
    </section>
  );
}
