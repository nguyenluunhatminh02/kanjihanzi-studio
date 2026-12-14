import Link from 'next/link';
import { cn } from '@/lib/utils';
import { GridPaper, InkBrushStroke } from './decorations';

const languages = [
  {
    id: 'japanese',
    nativeLabel: '日本語',
    englishLabel: 'Japanese',
    title: 'Japanese Kanji',
    track: 'JLPT-oriented · N5 → N1',
    description:
      'Structured Kanji pathways from beginner N5 through advanced N1. Onyomi, kunyomi, radicals, and vocabulary in every lesson.',
    href: '/learn/japanese',
    accent: 'bg-[#1a1a1a]',
    accentText: 'text-[#faf8f3]',
    badge: 'Nihongo',
    glyph: '日',
  },
  {
    id: 'chinese',
    nativeLabel: '中文',
    englishLabel: 'Chinese',
    title: 'Chinese Hanzi',
    track: 'Beginner → Advanced',
    description:
      'Simplified and Traditional Hanzi with Pinyin, tone marks, and curriculum levels you can map to HSK when ready.',
    href: '/learn/chinese',
    accent: 'bg-[#c23a2b]',
    accentText: 'text-[#faf8f3]',
    badge: 'Zhongwen',
    glyph: '中',
  },
] as const;

/**
 * CHOOSE LANGUAGE cards — direct entry into both learning programs (PRD 10.1).
 */
export function LanguageCards() {
  return (
    <section
      id="choose-language"
      aria-labelledby="choose-language-heading"
      className="relative border-b bg-[#f3efe6] dark:bg-background dark:border-border"
    >
      <GridPaper />
      <div className="relative mx-auto max-w-6xl px-4 py-20 sm:px-6 lg:px-8 lg:py-24">
        <div className="text-center">
          <p className="text-xs font-semibold uppercase tracking-[0.22em] text-[#1a1a1a]/55">
            Choose language
          </p>
          <h2
            id="choose-language-heading"
            className="mt-4 font-serif text-3xl font-semibold tracking-tight text-[#1a1a1a] dark:text-foreground sm:text-4xl"
          >
            Pick your path
          </h2>
          <InkBrushStroke className="mx-auto mt-4 h-5 w-36" />
          <p className="mx-auto mt-5 max-w-xl text-base text-[#1a1a1a]/65">
            Two independent programs on one platform. Script differences are respected — never
            assumed identical.
          </p>
        </div>

        <div className="mt-12 grid gap-6 md:grid-cols-2 lg:gap-8">
          {languages.map((lang) => (
            <article
              key={lang.id}
              className="group relative flex flex-col overflow-hidden rounded-3xl border border-[#1a1a1a]/12 bg-[#faf8f3] shadow-[0_20px_50px_-30px_rgba(26,26,26,0.35)] transition duration-300 hover:-translate-y-1 hover:shadow-[0_28px_60px_-28px_rgba(26,26,26,0.4)] dark:bg-card dark:border-border"
            >
              <div className="flex items-start justify-between px-7 pt-7">
                <div>
                  <span
                    className={cn(
                      'inline-flex rounded-full px-3 py-1 text-[11px] font-semibold uppercase tracking-widest',
                      lang.accent,
                      lang.accentText,
                    )}
                  >
                    {lang.badge}
                  </span>
                  <p className="mt-5 font-serif text-5xl font-semibold leading-none tracking-tight text-[#1a1a1a] dark:text-card-foreground sm:text-6xl">
                    {lang.nativeLabel}
                  </p>
                  <p className="mt-3 text-sm font-medium uppercase tracking-[0.18em] text-[#1a1a1a]/50">
                    {lang.englishLabel}
                  </p>
                </div>
                <span
                  aria-hidden="true"
                  className="font-serif text-7xl leading-none text-[#1a1a1a]/10 transition group-hover:text-[#c23a2b]/30"
                >
                  {lang.glyph}
                </span>
              </div>

              <div className="flex flex-1 flex-col px-7 pb-7 pt-6">
                <h3 className="font-serif text-2xl font-semibold text-[#1a1a1a] dark:text-card-foreground">{lang.title}</h3>
                <p className="mt-1 text-sm font-medium text-[#c23a2b]">{lang.track}</p>
                <p className="mt-4 flex-1 text-sm leading-relaxed text-[#1a1a1a]/65 dark:text-muted-foreground">
                  {lang.description}
                </p>
                <Link
                  href={lang.href}
                  className={cn(
                    'mt-7 inline-flex h-12 w-full items-center justify-center whitespace-nowrap rounded-full text-base font-medium transition-opacity hover:opacity-90 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#1a1a1a] focus-visible:ring-offset-2 focus-visible:ring-offset-[#faf8f3]',
                    lang.accent,
                    lang.accentText,
                  )}
                >
                  Start Learning
                </Link>
              </div>
            </article>
          ))}
        </div>
      </div>
    </section>
  );
}
