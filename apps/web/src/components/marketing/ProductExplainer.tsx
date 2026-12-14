import { GridPaper, InkBrushStroke } from './decorations';

const differentiators = [
  {
    title: 'Understand',
    body: 'Readings, meanings, radical, and stroke count in context — not isolated flashcards.',
    glyph: '理',
  },
  {
    title: 'See the order',
    body: 'Animated stroke sequence with numbers, so you learn construction — not just the shape.',
    glyph: '順',
  },
  {
    title: 'Trace, then freehand',
    body: 'Follow a faint guide first. Remove it when you are ready to write from memory.',
    glyph: '写',
  },
  {
    title: 'Stroke-level feedback',
    body: 'Learn which stroke failed and why: order, direction, endpoints, trajectory.',
    glyph: '評',
  },
] as const;

/**
 * Product explainer — differentiates stroke-practice from flashcards/dictionaries.
 */
export function ProductExplainer() {
  return (
    <section
      id="product"
      aria-labelledby="product-heading"
      className="relative border-b bg-[#faf8f3] dark:bg-background dark:border-border"
    >
      <GridPaper className="opacity-60" />
      <div className="relative mx-auto max-w-6xl px-4 py-20 sm:px-6 lg:px-8 lg:py-24">
        <div className="mx-auto max-w-2xl text-center">
          <p className="text-xs font-semibold uppercase tracking-[0.2em] text-[#c23a2b]">
            Why it works
          </p>
          <h2
            id="product-heading"
            className="mt-4 font-serif text-3xl font-semibold tracking-tight text-[#1a1a1a] dark:text-foreground sm:text-4xl"
          >
            Not another flashcard app
          </h2>
          <InkBrushStroke className="mx-auto mt-4 h-5 w-40" />
          <p className="mt-6 text-base leading-relaxed text-[#1a1a1a]/70 dark:text-muted-foreground sm:text-lg">
            Recognition is not recall. KanjiHanzi Studio centers the handwriting workspace: watch,
            trace, write, and fix the exact stroke that went wrong.
          </p>
        </div>

        <ul className="mt-14 grid gap-6 sm:grid-cols-2 lg:grid-cols-4">
          {differentiators.map((item) => (
            <li
              key={item.title}
              className="group relative rounded-2xl border border-[#1a1a1a]/10 bg-white/70 p-6 shadow-[0_1px_0_rgba(26,26,26,0.04)] backdrop-blur-sm transition hover:border-[#1a1a1a]/20 hover:bg-white dark:bg-card dark:border-border dark:hover:bg-card/80"
            >
              <span
                aria-hidden="true"
                className="font-serif text-4xl leading-none text-[#1a1a1a]/10 transition group-hover:text-[#c23a2b]/45"
              >
                {item.glyph}
              </span>
              <h3 className="mt-4 font-serif text-lg font-semibold text-[#1a1a1a] dark:text-card-foreground">{item.title}</h3>
              <p className="mt-2 text-sm leading-relaxed text-[#1a1a1a]/65 dark:text-muted-foreground">{item.body}</p>
            </li>
          ))}
        </ul>
      </div>
    </section>
  );
}
