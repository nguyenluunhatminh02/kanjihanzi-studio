'use client';

/**
 * Admin stroke-data pipeline page (PRD 29.1–29.2, FR-047–FR-050, E09-04/05).
 *
 * Full workflow: import (paste / upload / seed), PRD 21.4 validation report,
 * canvas preview with stroke numbers + animation, publish / reject with
 * reason, dataset sources with license fields, and version history.
 */

import Link from 'next/link';
import { useState } from 'react';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select';
import { Skeleton } from '@/components/ui/skeleton';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { useAdminStrokeData } from '@/lib/api/hooks/useAdmin';
import type { StrokeDataPipelineStatus } from '@kanjihanzi/shared';
import { StrokeImportForm } from '@/features/admin/stroke/components/StrokeImportForm';
import { DatasetSourcesList } from '@/features/admin/stroke/components/DatasetSourcesList';

const STATUS_VARIANT: Record<
  StrokeDataPipelineStatus,
  'success' | 'secondary' | 'warning' | 'destructive' | 'outline'
> = {
  DRAFT: 'outline',
  IMPORTED: 'secondary',
  VALIDATING: 'warning',
  REVIEWED: 'secondary',
  PUBLISHED: 'success',
  REJECTED: 'destructive',
  SUPERSEDED: 'warning',
};

const STATUS_FILTERS: Array<{ value: string; label: string }> = [
  { value: 'all', label: 'All statuses' },
  { value: 'IMPORTED', label: 'Imported' },
  { value: 'REVIEWED', label: 'Reviewed' },
  { value: 'PUBLISHED', label: 'Published' },
  { value: 'REJECTED', label: 'Rejected' },
  { value: 'SUPERSEDED', label: 'Superseded' },
];

export default function AdminStrokeDataPage() {
  const [importOpen, setImportOpen] = useState(false);
  const [statusFilter, setStatusFilter] = useState('all');
  const [query, setQuery] = useState('');

  const { data, isLoading, isError, error, refetch } = useAdminStrokeData({
    status: statusFilter === 'all' ? undefined : (statusFilter as StrokeDataPipelineStatus),
    q: query || undefined,
  });

  const datasets = data ?? [];

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="text-2xl font-bold tracking-tight">Stroke Data</h2>
          <p className="text-muted-foreground">
            Import datasets, inspect source and license, validate against PRD 21.4,
            then publish immutable versions.
          </p>
        </div>
        <div className="flex items-center gap-2">
          <Badge variant="outline">DRAFT → PUBLISHED</Badge>
          <Button onClick={() => setImportOpen(true)}>Import stroke data</Button>
        </div>
      </div>

      <div className="grid gap-4 md:grid-cols-3">
        <Card>
          <CardHeader>
            <CardTitle className="text-base">1. Import</CardTitle>
            <CardDescription>
              Paste JSON, upload a file, or pick from the bundled seed catalog.
            </CardDescription>
          </CardHeader>
          <CardContent>
            <p className="text-sm text-muted-foreground">
              Provenance and license fields are recorded with every import (PRD 21.2).
            </p>
          </CardContent>
        </Card>
        <Card>
          <CardHeader>
            <CardTitle className="text-base">2. Validate</CardTitle>
            <CardDescription>
              Client and server quality checks per PRD 21.4.
            </CardDescription>
          </CardHeader>
          <CardContent>
            <p className="text-sm text-muted-foreground">
              Preview centerlines with stroke numbers and play the order animation.
            </p>
          </CardContent>
        </Card>
        <Card>
          <CardHeader>
            <CardTitle className="text-base">3. Publish</CardTitle>
            <CardDescription>
              Publish or reject with a reason; published versions are immutable.
            </CardDescription>
          </CardHeader>
          <CardContent>
            <p className="text-sm text-muted-foreground">
              Superseding a publish marks older versions SUPERSEDED (PRD 21.5).
            </p>
          </CardContent>
        </Card>
      </div>

      <Tabs defaultValue="pipeline">
        <TabsList>
          <TabsTrigger value="pipeline">Pipeline</TabsTrigger>
          <TabsTrigger value="sources">Dataset sources</TabsTrigger>
        </TabsList>

        <TabsContent value="pipeline" className="space-y-4">
          <div className="flex flex-wrap items-center gap-3">
            <Input
              placeholder="Filter by glyph or dataset…"
              value={query}
              onChange={(event) => setQuery(event.target.value)}
              className="max-w-xs"
              aria-label="Filter stroke datasets"
            />
            <Select value={statusFilter} onValueChange={setStatusFilter}>
              <SelectTrigger className="w-44" aria-label="Filter by status">
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                {STATUS_FILTERS.map((option) => (
                  <SelectItem key={option.value} value={option.value}>
                    {option.label}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>

          <Card>
            <CardHeader>
              <CardTitle className="text-base">Stroke datasets</CardTitle>
              <CardDescription>
                Assets tracked by the admin pipeline (import → validate → publish).
                Open a row for preview, validation report, publish / reject and
                version history.
              </CardDescription>
            </CardHeader>
            <CardContent>
              {isLoading && (
                <div className="space-y-2">
                  {Array.from({ length: 3 }).map((_, index) => (
                    <Skeleton key={index} className="h-12 w-full" />
                  ))}
                </div>
              )}

              {isError && (
                <div className="space-y-2">
                  <p className="text-sm text-destructive">
                    Failed to load stroke datasets:{' '}
                    {error instanceof Error ? error.message : 'unknown error'}. The
                    GET /admin/stroke-data endpoint may not be implemented yet.
                  </p>
                  <Button variant="outline" size="sm" onClick={() => refetch()}>
                    Retry
                  </Button>
                </div>
              )}

              {!isLoading && !isError && datasets.length === 0 && (
                <p className="text-sm text-muted-foreground">
                  No stroke datasets yet. Import one to begin the publishing workflow.
                </p>
              )}

              {!isLoading && !isError && datasets.length > 0 && (
                <ul className="divide-y">
                  {datasets.map((item) => (
                    <li key={item.strokeSetId}>
                      <Link
                        href={`/admin/stroke-data/${item.strokeSetId}`}
                        className="flex items-center justify-between gap-3 py-3 text-sm transition-colors hover:bg-muted/40"
                      >
                        <div className="min-w-0">
                          <p className="truncate font-medium">
                            <span className="mr-2 text-lg leading-none">
                              {item.glyph}
                            </span>
                            {item.writingStandard}
                          </p>
                          <p className="truncate text-xs text-muted-foreground">
                            {item.sourceName} · v{item.datasetVersion} ·{' '}
                            {new Date(item.createdAt).toLocaleDateString()}
                            {item.publishedAt &&
                              ` · published ${new Date(item.publishedAt).toLocaleDateString()}`}
                          </p>
                        </div>
                        <Badge variant={STATUS_VARIANT[item.status] ?? 'secondary'}>
                          {item.status}
                        </Badge>
                      </Link>
                    </li>
                  ))}
                </ul>
              )}
            </CardContent>
          </Card>
        </TabsContent>

        <TabsContent value="sources">
          <DatasetSourcesList />
        </TabsContent>
      </Tabs>

      <StrokeImportForm
        open={importOpen}
        onOpenChange={setImportOpen}
        onSuccess={() => refetch()}
      />
    </div>
  );
}

function Input(props: React.InputHTMLAttributes<HTMLInputElement>) {
  return (
    <input
      {...props}
      className={
        props.className ??
        'flex h-10 w-full rounded-md border border-input bg-background px-3 py-2 text-sm'
      }
    />
  );
}
