import type { Metadata } from 'next';

export const metadata: Metadata = {
  title: 'Terms of Service',
  description: 'Terms of use for KanjiHanzi Studio.',
};

export default function TermsPage() {
  return (
    <main id="main-content" className="container mx-auto px-4 py-12 max-w-3xl">
      <h1 className="text-3xl font-bold mb-6">Terms of Service</h1>
      <div className="prose prose-neutral dark:prose-invert max-w-none space-y-4 text-muted-foreground">
        <p className="text-sm text-muted-foreground">Last updated: December 13, 2026</p>

        <h2 className="text-xl font-semibold text-foreground">1. The service</h2>
        <p>
          KanjiHanzi Studio is a learning tool for practicing Japanese Kanji and Chinese Hanzi
          writing. It is provided for educational use.
        </p>

        <h2 className="text-xl font-semibold text-foreground">2. Scores are not credentials</h2>
        <p>
          Writing scores reflect a stroke-geometry model in your browser. They are not an aesthetic
          handwriting judgment, not a teacher assessment, and not an official JLPT or HSK result.
        </p>

        <h2 className="text-xl font-semibold text-foreground">3. Accounts</h2>
        <ul className="list-disc pl-6 space-y-1">
          <li>You are responsible for keeping your credentials secure.</li>
          <li>Do not attempt to access other users&apos; accounts or data.</li>
          <li>Abusive or automated scraping of content may be restricted.</li>
        </ul>

        <h2 className="text-xl font-semibold text-foreground">4. Content and datasets</h2>
        <p>
          Third-party stroke datasets remain under their original licenses. Attribution is provided
          with the assets. Curriculum labels are curated learning pathways, not official examination
          syllabi.
        </p>

        <h2 className="text-xl font-semibold text-foreground">5. Availability</h2>
        <p>
          The service may change, pause, or be discontinued. Feature availability can vary by
          environment and content coverage.
        </p>

        <h2 className="text-xl font-semibold text-foreground">6. Liability</h2>
        <p>
          The service is provided &quot;as is&quot; without warranties of any kind, to the extent
          permitted by law.
        </p>

        <h2 className="text-xl font-semibold text-foreground">7. Contact</h2>
        <p>
          Questions about these terms can be raised via the project repository or support channel.
        </p>
      </div>
    </main>
  );
}
