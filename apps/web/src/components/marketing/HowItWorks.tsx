import { GridPaper, InkBrushStroke } from './decorations';

const steps = [
  {
    key: 'learn',
    index: '01',
    title: 'Learn',
    body: 'Open a level-based track. Read meaning, readings, radical, and stroke count in context.',
    glyph: '学',
  },
  {
    key: 'watch',
    index: '02',
    title: 'Watch',
    body: 'Play stroke-order animation with numbered strokes. Pause, replay, and adjust speed.',
    glyph: '見',
  },
  {
    key: 'write',
    index: '03',
    title: 'Write',
    body: 'Trace the guide, then switch to freehand. Mouse, touch, and stylus all work.',
    glyph: '書',
  },
  {
    key: 'improve',
    index: '04',
    title: 'Improve',
    body: 'Get stroke-level feedback — order, direction, endpoints — and retry until it clicks.',
    glyph: '上',
  },
] as const;

/**
 * How It Works strip — Learn → Watch → Write → Improve (PRD 10.1).
 */
export function HowItWorks() {
  return (
    <section
      id="how-it-works"
      aria-labelledby="how-it-works-heading"
      className="relative border-b bg-[#faf8f3] dark:bg-background dark:border-border"
    >
      <GridPaper className="opacity-70" />
      <div className="relative mx-auto max-w-6xl px-4 py-20 sm:px-6 lg:px-8 lg:py-24">
        <div className="mx-auto max-w-2xl text-center">
          <p className="text-xs font-semibold uppercase tracking-[0.22em] text-[#1a1a1a]/55">
            How it works
          </p>
          <h2
            id="how-it-works-heading"
            className="mt-4 font-serif text-3xl font-semibold tracking-tight text-[#1a1a1a] dark:text-foreground sm:text-4xl"
          >
            Four steps to a better stroke
          </h2>
          <InkBrushStroke className="mx-auto mt-4 h-5 w-44" />
        </div>

        <ol className="relative mt-14 grid gap-8 sm:grid-cols-2 lg:grid-cols-4 lg:gap-6">
          <li
            aria-hidden="true"
            className="absolute left-[12%] right-[12%] top-9 hidden h-px bg-[linear-gradient(90deg,transparent,rgba(26,26,26,0.22)_12%,rgba(26,26,26,0.22)_88%,transparent)] lg:block"
          />
          {steps.map((step) => (
            <li key={step.key} className="relative">
              <div className="flex items-center gap-3 lg:block">
                <div className="relative z-10 flex h-16 w-16 shrink-0 items-center justify-center rounded-full border border-[#1a1a1a]/15 bg-[#faf8f3] shadow-[0_8px_24px_-16px_rgba(26,26,26,0.4)] dark:bg-card dark:border-border">
                  <span className="font-serif text-2xl font-semibold text-[#1a1a1a] dark:text-card-foreground">
                    {step.glyph}
                  </span>
                </div>
                <div className="lg:mt-5">
                  <span className="text-[11px] font-semibold uppercase tracking-[0.2em] text-[#c23a2b]">
                    {step.index}
                  </span>
                  <h3 className="mt-1 font-serif text-xl font-semibold text-[#1a1a1a] dark:text-foreground">
                    {step.title}
                  </h3>
                </div>
              </div>
              <p className="mt-3 text-sm leading-relaxed text-[#1a1a1a]/65 dark:text-muted-foreground">{step.body}</p>
            </li>
          ))}
        </ol>
      </div>
    </section>
  );
}
