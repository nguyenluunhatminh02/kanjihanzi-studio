import type { Metadata } from 'next';
import {
  GuestCta,
  HowItWorks,
  LanguageCards,
  MarketingFooter,
  ProductExplainer,
  Hero,
} from '@/components/marketing';

export const metadata: Metadata = {
  title: 'KanjiHanzi Studio — Master Every Stroke',
  description:
    'Learn Japanese Kanji and Chinese Hanzi from beginner to advanced. Watch stroke order, trace, write freehand, and get stroke-level feedback — start as a guest.',
  keywords: [
    'learn Kanji',
    'learn Hanzi',
    'Japanese writing practice',
    'Chinese writing practice',
    'stroke order',
    'JLPT N5',
    'HSK beginner',
    'handwriting feedback',
  ],
  openGraph: {
    title: 'KanjiHanzi Studio — Master Every Stroke',
    description:
      'Interactive stroke practice for Japanese Kanji and Chinese Hanzi. Guest-first learning with real-time writing feedback.',
    url: '/',
    siteName: 'KanjiHanzi Studio',
    type: 'website',
    locale: 'en_US',
  },
  twitter: {
    card: 'summary_large_image',
    title: 'KanjiHanzi Studio — Master Every Stroke',
    description:
      'Learn Japanese Kanji and Chinese Hanzi through interactive stroke practice.',
  },
  alternates: {
    canonical: '/',
  },
  robots: {
    index: true,
    follow: true,
  },
};

const siteUrl = 'https://kanjihanzi.studio';

const organizationLd = {
  '@context': 'https://schema.org',
  '@type': 'WebSite',
  name: 'KanjiHanzi Studio',
  url: siteUrl,
  description:
    'Public learning platform for Japanese Kanji and Chinese Hanzi writing practice with stroke-level feedback.',
  inLanguage: ['en', 'ja', 'zh'],
  potentialAction: {
    '@type': 'SearchAction',
    target: `${siteUrl}/characters?q={search_term_string}`,
    'query-input': 'required name=search_term_string',
  },
} as const;

/**
 * Landing page (PRD 10.1): hero, product explainer, language cards,
 * how-it-works strip, guest-first CTA, and marketing footer.
 */
export default function MarketingPage() {
  return (
    <>
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: JSON.stringify(organizationLd) }}
      />
      <Hero />
      <ProductExplainer />
      <LanguageCards />
      <HowItWorks />
      <GuestCta />
      <MarketingFooter />
    </>
  );
}
