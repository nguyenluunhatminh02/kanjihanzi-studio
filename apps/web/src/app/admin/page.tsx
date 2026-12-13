import type { Metadata } from 'next';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';

export const metadata: Metadata = {
  title: 'Admin Overview',
};

const SECTIONS = [
  {
    title: 'Characters',
    href: '/admin/characters',
    description: 'Search and edit character metadata, readings and meanings.',
  },
  {
    title: 'Lessons',
    href: '/admin/lessons',
    description: 'Manage tracks, levels, lessons and character assignments.',
  },
  {
    title: 'Stroke Data',
    href: '/admin/stroke-data',
    description: 'Import datasets, inspect licenses, validate and publish assets.',
  },
  {
    title: 'Users',
    href: '/admin/users',
    description: 'Review registered accounts and role assignments.',
  },
  {
    title: 'Analytics',
    href: '/admin/analytics',
    description: 'Product funnel and learning metrics.',
  },
  {
    title: 'Audit',
    href: '/admin/audit',
    description: 'Log of admin actions on content and assets.',
  },
] as const;

/**
 * Admin overview page (PRD section 29).
 * The route is protected by the parent layout's AdminGuard, so this page
 * only renders for authenticated ADMIN users.
 */
export default function AdminOverviewPage() {
  return (
    <div className="space-y-6">
      <div>
        <h2 className="text-2xl font-bold tracking-tight">Overview</h2>
        <p className="text-muted-foreground">
          Content operations hub (PRD section 29). Pick a section below.
        </p>
      </div>
      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
        {SECTIONS.map((section) => (
          <Card key={section.href}>
            <CardHeader>
              <CardTitle className="text-base">{section.title}</CardTitle>
              <CardDescription>{section.description}</CardDescription>
            </CardHeader>
            <CardContent>
              <a
                href={section.href}
                className="text-sm font-medium text-primary hover:underline"
              >
                Open {section.title} →
              </a>
            </CardContent>
          </Card>
        ))}
      </div>
    </div>
  );
}
