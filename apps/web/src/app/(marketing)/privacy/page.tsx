import type { Metadata } from 'next';

export const metadata: Metadata = {
  title: 'Privacy Policy',
  description: 'How KanjiHanzi Studio handles your data and learning progress.',
};

export default function PrivacyPage() {
  return (
    <main id="main-content" className="container mx-auto px-4 py-12 max-w-3xl">
      <h1 className="text-3xl font-bold mb-6">Privacy Policy</h1>
      <div className="prose prose-neutral dark:prose-invert max-w-none space-y-4 text-muted-foreground">
        <p className="text-sm text-muted-foreground">Last updated: December 13, 2026</p>

        <h2 className="text-xl font-semibold text-foreground">What we collect</h2>
        <ul className="list-disc pl-6 space-y-1">
          <li>
            <strong className="text-foreground">Account data:</strong> email address and display
            name when you create an account.
          </li>
          <li>
            <strong className="text-foreground">Learning progress:</strong> lesson completions,
            character mastery state, practice attempt summaries, and review schedules — only when
            you are signed in or choose to sync guest progress.
          </li>
          <li>
            <strong className="text-foreground">Guest data (local only):</strong> progress saved in
            your browser (IndexedDB) stays on your device until you sign in and confirm a merge.
          </li>
        </ul>

        <h2 className="text-xl font-semibold text-foreground">What we do not collect</h2>
        <ul className="list-disc pl-6 space-y-1">
          <li>Raw handwriting traces or pointer trajectories by default.</li>
          <li>Payment information (payments are not part of this release).</li>
          <li>Advertising identifiers or third-party tracking pixels.</li>
        </ul>

        <h2 className="text-xl font-semibold text-foreground">How data is used</h2>
        <ul className="list-disc pl-6 space-y-1">
          <li>To provide stroke-level feedback and spaced-repetition review.</li>
          <li>To synchronize progress across devices when signed in.</li>
          <li>To operate, secure, and improve the service (aggregate analytics only).</li>
        </ul>

        <h2 className="text-xl font-semibold text-foreground">Third-party stroke data</h2>
        <p>
          Character stroke geometry is sourced from third-party datasets under their respective
          licenses (for example KanjiVG under CC BY-SA 3.0 and hanzi-writer-data under the Arphic
          Public License). Attribution notices ship with the application assets.
        </p>

        <h2 className="text-xl font-semibold text-foreground">Your choices</h2>
        <ul className="list-disc pl-6 space-y-1">
          <li>Use the product as a guest without creating an account.</li>
          <li>Export your learning data from the Profile page.</li>
          <li>Request account deletion from the Profile page (or contact support).</li>
        </ul>

        <h2 className="text-xl font-semibold text-foreground">Contact</h2>
        <p>
          Questions about this policy can be raised via the project repository or support channel.
        </p>
      </div>
    </main>
  );
}
