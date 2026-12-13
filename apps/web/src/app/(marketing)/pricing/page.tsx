import type { Metadata } from 'next';
import Link from 'next/link';

import { Badge } from '@/components/ui/badge';
import { Button, buttonVariants } from '@/components/ui/button';
import {
  Card,
  CardContent,
  CardDescription,
  CardFooter,
  CardHeader,
  CardTitle,
} from '@/components/ui/card';
import { cn } from '@/lib/utils';

export const metadata: Metadata = {
  title: 'Pricing',
  description:
    'Free forever for the beginner track. Lifetime unlock for every level and advanced analytics — coming soon.',
};

const freeFeatures = [
  'Full beginner track: JLPT N5 and HSK 1 lessons',
  'Unlimited writing practice on free characters',
  'Stroke animation with step-by-step order guidance',
  'Spaced-repetition review queue',
  'Progress tracking and guest-mode practice',
];

const lifetimeFeatures = [
  'Everything in Free, plus:',
  'All levels: JLPT N1–N5 and HSK 1–6',
  'Full character dictionary and advanced curriculum',
  'Advanced analytics: mastery trends, retention, weak-stroke reports',
  'Priority access to new lessons and features',
  'One-time payment — no subscription',
];

function FeatureList({ features }: { features: string[] }) {
  return (
    <ul className="space-y-3">
      {features.map((feature) => (
        <li key={feature} className="flex items-start gap-3">
          <svg
            aria-hidden="true"
            viewBox="0 0 20 20"
            fill="currentColor"
            className="mt-1 h-4 w-4 shrink-0 text-primary"
          >
            <path
              fillRule="evenodd"
              d="M16.704 4.153a.75.75 0 0 1 .143 1.052l-8 10.5a.75.75 0 0 1-1.127.075l-4.5-4.5a.75.75 0 0 1 1.06-1.06l3.894 3.893 7.48-9.817a.75.75 0 0 1 1.05-.143Z"
              clipRule="evenodd"
            />
          </svg>
          <span className="text-sm leading-relaxed text-muted-foreground">{feature}</span>
        </li>
      ))}
    </ul>
  );
}

export default function PricingPage() {
  return (
    <main id="main-content" className="container mx-auto px-4 py-12 max-w-5xl">
      <header className="mx-auto max-w-2xl text-center">
        <h1 className="text-3xl font-bold tracking-tight sm:text-4xl">Pricing</h1>
        <p className="mt-4 text-base leading-relaxed text-muted-foreground sm:text-lg">
          A serious study tool for JLPT and HSK candidates. Start on the beginner track free —
          forever — and unlock every level with a single lifetime purchase when you are ready.
        </p>
      </header>

      <div className="mt-12 grid gap-6 md:grid-cols-2">
        {/* Free tier */}
        <Card className="flex flex-col">
          <CardHeader>
            <div className="flex items-center justify-between gap-2">
              <CardTitle className="text-xl">Free</CardTitle>
              <Badge variant="secondary">Free forever</Badge>
            </div>
            <CardDescription>
              Everything you need to work through the beginner track with stroke-accurate feedback.
            </CardDescription>
            <p className="pt-2 text-3xl font-semibold">
              $0 <span className="text-base font-normal text-muted-foreground">/ always</span>
            </p>
          </CardHeader>
          <CardContent className="flex-1">
            <FeatureList features={freeFeatures} />
          </CardContent>
          <CardFooter className="flex-col gap-2 sm:flex-row">
            <Link href="/register" className={cn(buttonVariants.default, 'w-full sm:w-auto')}>
              Start free
            </Link>
            <Link href="/learn" className={cn(buttonVariants.outline, 'w-full sm:w-auto')}>
              Browse curriculum
            </Link>
          </CardFooter>
        </Card>

        {/* Lifetime tier — coming soon */}
        <Card className="relative flex flex-col border-primary/40">
          <CardHeader>
            <div className="flex items-center justify-between gap-2">
              <CardTitle className="text-xl">Lifetime</CardTitle>
              <Badge>Coming soon</Badge>
            </div>
            <CardDescription>
              One payment unlocks the full curriculum and deeper progress analytics — no
              subscription.
            </CardDescription>
            <p className="pt-2 text-3xl font-semibold">
              TBD <span className="text-base font-normal text-muted-foreground">/ one-time</span>
            </p>
          </CardHeader>
          <CardContent className="flex-1">
            <FeatureList features={lifetimeFeatures} />
          </CardContent>
          <CardFooter className="flex-col gap-2 sm:flex-row">
            <Button disabled className="w-full sm:w-auto" aria-disabled="true">
              Not available yet
            </Button>
            <span className="text-xs text-muted-foreground">
              Payments are not live — the free tier stays free.
            </span>
          </CardFooter>
        </Card>
      </div>

      {/* What stays free / what the paid plan adds */}
      <section aria-labelledby="faq-heading" className="mx-auto mt-14 max-w-3xl">
        <h2 id="faq-heading" className="text-xl font-semibold">
          Straight answers
        </h2>
        <div className="mt-6 space-y-6 text-sm leading-relaxed text-muted-foreground">
          <div>
            <h3 className="font-medium text-foreground">Is the beginner track really free?</h3>
            <p className="mt-1">
              Yes. The full beginner track — JLPT N5 and HSK 1 lessons — plus unlimited writing
              practice on free characters and stroke animation, stays free with no time limit and no
              credit card.
            </p>
          </div>
          <div>
            <h3 className="font-medium text-foreground">What does the lifetime plan include?</h3>
            <p className="mt-1">
              When it ships, a single payment will unlock every level (JLPT N1–N5, HSK 1–6), the
              complete character curriculum, and advanced analytics such as mastery trends and
              retention reports. It is marked &ldquo;Coming soon&rdquo; — nothing to purchase today.
            </p>
          </div>
          <div>
            <h3 className="font-medium text-foreground">Will free accounts lose anything?</h3>
            <p className="mt-1">
              No. Features listed under Free remain free. Paid unlocks only add levels and
              analytics; they never remove core practice tools from free accounts.
            </p>
          </div>
        </div>
        <p className="mt-8 text-sm text-muted-foreground">
          Questions about plans or features?{' '}
          <Link href="/contact" className="text-primary underline-offset-4 hover:underline">
            Contact us
          </Link>
          .
        </p>
      </section>
    </main>
  );
}
