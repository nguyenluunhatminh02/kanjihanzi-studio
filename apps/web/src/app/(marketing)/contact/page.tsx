import type { Metadata } from 'next';

export const metadata: Metadata = {
  title: 'Contact',
  description: 'Contact the KanjiHanzi Studio project.',
};

export default function ContactPage() {
  return (
    <main id="main-content" className="container mx-auto px-4 py-12 max-w-3xl">
      <h1 className="text-3xl font-bold mb-6">Contact</h1>
      <div className="space-y-4 text-muted-foreground">
        <p>
          Questions, bug reports, content corrections, or dataset license notices can be sent
          through the project repository issue tracker.
        </p>
        <h2 className="text-xl font-semibold text-foreground">What to include</h2>
        <ul className="list-disc pl-6 space-y-1">
          <li>Page or endpoint where you saw the problem</li>
          <li>Browser and device (especially for drawing/input issues)</li>
          <li>Character glyph and language track if content-related</li>
        </ul>
        <p className="text-sm">
          For data attribution or license questions, see the LICENSE and NOTICE files shipped with
          stroke assets.
        </p>
      </div>
    </main>
  );
}
