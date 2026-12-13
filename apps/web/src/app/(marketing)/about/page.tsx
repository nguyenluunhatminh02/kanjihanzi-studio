import type { Metadata } from 'next';

export const metadata: Metadata = {
  title: 'About',
  description: 'About KanjiHanzi Studio — deliberate character-writing practice.',
};

export default function AboutPage() {
  return (
    <main id="main-content" className="container mx-auto px-4 py-12 max-w-3xl">
      <h1 className="text-3xl font-bold mb-6">About KanjiHanzi Studio</h1>
      <div className="space-y-4 text-muted-foreground">
        <p>
          KanjiHanzi Studio helps learners move from recognizing a character to writing it
          independently with a reliable stroke sequence.
        </p>
        <p>
          The product centers on an interactive handwriting workspace: watch stroke order, trace the
          reference, write from memory, and receive stroke-level feedback — not a vague score.
        </p>
        <h2 className="text-xl font-semibold text-foreground">Two independent tracks</h2>
        <ul className="list-disc pl-6 space-y-1">
          <li>
            <strong className="text-foreground">Japanese Kanji</strong> — JLPT-oriented pathways
            from N5 to N1 with onyomi, kunyomi, radicals, and vocabulary.
          </li>
          <li>
            <strong className="text-foreground">Chinese Hanzi</strong> — Simplified and Traditional
            scripts with Pinyin and configurable curriculum levels.
          </li>
        </ul>
        <h2 className="text-xl font-semibold text-foreground">Guest-first</h2>
        <p>
          You can start practicing without an account. Progress stays on your device until you sign
          in and choose to sync.
        </p>
        <h2 className="text-xl font-semibold text-foreground">Honest evaluation</h2>
        <p>
          Scores come from a stroke-geometry model in your browser. They are not an aesthetic
          penmanship judgment and not an official exam result.
        </p>
      </div>
    </main>
  );
}
