import type { Metadata } from 'next';
import { Inter, Noto_Serif_JP } from 'next/font/google';
import './globals.css';
import { Header } from '@/components/layout/Header';
import { ApiProviders } from '@/lib/api/providers';

const inter = Inter({
  subsets: ['latin'],
  variable: '--font-inter',
  display: 'swap',
});

// Variable font: one download covers all weights instead of four static files (PRD 26.1).
const notoSerifJp = Noto_Serif_JP({
  subsets: ['latin'],
  weight: 'variable',
  variable: '--font-noto-serif-jp',
  display: 'swap',
});

export const metadata: Metadata = {
  metadataBase: new URL('https://kanjihanzi.studio'),
  title: {
    default: 'KanjiHanzi Studio — Master Every Stroke',
    template: '%s | KanjiHanzi Studio',
  },
  manifest: '/manifest.json',
  icons: {
    icon: [{ url: '/icon.svg', type: 'image/svg+xml' }],
    apple: '/icon.svg',
  },
  description:
    'Learn Japanese Kanji and Chinese Hanzi from beginner to advanced. Watch stroke order, trace, write freehand, and get stroke-level feedback — no account required to start.',
  keywords: [
    'Kanji',
    'Hanzi',
    'Japanese',
    'Chinese',
    'stroke order',
    'handwriting',
    'JLPT',
    'HSK',
    'learn writing',
    'KanjiHanzi Studio',
  ],
  openGraph: {
    type: 'website',
    siteName: 'KanjiHanzi Studio',
    title: 'KanjiHanzi Studio — Master Every Stroke',
    description:
      'Interactive stroke-practice for Japanese Kanji and Chinese Hanzi. Guest-first learning with real-time writing feedback.',
    locale: 'en_US',
    url: 'https://kanjihanzi.studio',
  },
  twitter: {
    card: 'summary_large_image',
    title: 'KanjiHanzi Studio — Master Every Stroke',
    description: 'Learn Japanese Kanji and Chinese Hanzi through interactive stroke practice.',
  },
  robots: {
    index: true,
    follow: true,
  },
  alternates: {
    canonical: '/',
  },
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en" suppressHydrationWarning>
      <body className={`${inter.variable} ${notoSerifJp.variable} font-sans antialiased`}>
        <ApiProviders>
          <div className="flex min-h-screen flex-col">
            <Header />
            <main className="flex-1">{children}</main>
          </div>
        </ApiProviders>
      </body>
    </html>
  );
}
