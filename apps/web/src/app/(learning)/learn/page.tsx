import Link from 'next/link';
import { GuestBannerSlot } from '@/features/auth/profile/components/GuestBannerSlot';

export default function LearnPage() {
  return (
    <div className="container mx-auto px-4 py-16">
      <GuestBannerSlot />
      <h1 className="text-4xl font-bold">Learn</h1>
      <p className="mt-4 text-muted-foreground">Choose your learning path</p>
      <div className="mt-8 grid gap-6 sm:grid-cols-2">
        <Link href="/learn/japanese" className="rounded-lg border p-6 hover:bg-accent">
          <h2 className="text-2xl font-semibold">Japanese</h2>
        </Link>
        <Link href="/learn/chinese" className="rounded-lg border p-6 hover:bg-accent">
          <h2 className="text-2xl font-semibold">Chinese</h2>
        </Link>
      </div>
    </div>
  );
}
