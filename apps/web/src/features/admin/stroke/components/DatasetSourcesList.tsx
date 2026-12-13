/**
 * Dataset sources list with license fields (PRD 21.2).
 */
'use client';

import { useState } from 'react';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { z } from 'zod';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog';
import { Skeleton } from '@/components/ui/skeleton';
import { useDatasetSources, useCreateDatasetSource } from '../hooks';
import type { DatasetSourceSummary } from '../api';

const sourceSchema = z.object({
  name: z.string().min(1, 'Name is required'),
  sourceUrl: z.string().url('Must be a valid URL').optional().or(z.literal('')),
  licenseName: z.string().min(1, 'License name is required'),
  licenseUrl: z.string().url('Must be a valid URL').optional().or(z.literal('')),
  copyrightNotice: z.string().optional(),
  version: z.string().min(1, 'Version is required'),
});

type SourceFormData = z.infer<typeof sourceSchema>;

export function DatasetSourcesList() {
  const [dialogOpen, setDialogOpen] = useState(false);
  const { data: sources, isLoading, isError } = useDatasetSources();
  const createMutation = useCreateDatasetSource();

  const {
    register,
    handleSubmit,
    reset,
    formState: { errors },
  } = useForm<SourceFormData>({
    resolver: zodResolver(sourceSchema),
    defaultValues: {
      name: '',
      sourceUrl: '',
      licenseName: '',
      licenseUrl: '',
      copyrightNotice: '',
      version: '',
    },
  });

  const onSubmit = async (data: SourceFormData) => {
    try {
      await createMutation.mutateAsync({
        name: data.name,
        sourceUrl: data.sourceUrl || '',
        licenseName: data.licenseName,
        licenseUrl: data.licenseUrl || '',
        copyrightNotice: data.copyrightNotice || '',
        version: data.version,
      });
      reset();
      setDialogOpen(false);
    } catch (error) {
      console.error('Failed to create source:', error);
    }
  };

  return (
    <Card>
      <CardHeader>
        <div className="flex items-center justify-between">
          <CardTitle>Dataset Sources</CardTitle>
          <Button size="sm" onClick={() => setDialogOpen(true)}>
            Add Source
          </Button>
        </div>
      </CardHeader>
      <CardContent>
        {isLoading && (
          <div className="space-y-2">
            {Array.from({ length: 3 }).map((_, i) => (
              <Skeleton key={i} className="h-16 w-full" />
            ))}
          </div>
        )}

        {isError && (
          <p className="text-sm text-destructive">
            Failed to load dataset sources. The endpoint may not be implemented yet.
          </p>
        )}

        {!isLoading && !isError && sources?.length === 0 && (
          <p className="text-sm text-muted-foreground">No dataset sources registered yet.</p>
        )}

        {!isLoading && !isError && sources && sources.length > 0 && (
          <ul className="space-y-3">
            {sources.map((source) => (
              <SourceItem key={source.id} source={source} />
            ))}
          </ul>
        )}
      </CardContent>

      <Dialog open={dialogOpen} onOpenChange={setDialogOpen}>
        <DialogContent className="max-w-2xl">
          <DialogHeader>
            <DialogTitle>Add Dataset Source</DialogTitle>
            <DialogDescription>
              Register a new data source with license and provenance metadata (PRD 21.2).
            </DialogDescription>
          </DialogHeader>

          <form onSubmit={handleSubmit(onSubmit)} className="space-y-4">
            <div className="grid gap-4 sm:grid-cols-2">
              <div>
                <Label htmlFor="name">Source Name</Label>
                <Input id="name" {...register('name')} />
                {errors.name && (
                  <p className="mt-1 text-xs text-destructive">{errors.name.message}</p>
                )}
              </div>

              <div>
                <Label htmlFor="version">Version</Label>
                <Input id="version" {...register('version')} />
                {errors.version && (
                  <p className="mt-1 text-xs text-destructive">{errors.version.message}</p>
                )}
              </div>

              <div className="sm:col-span-2">
                <Label htmlFor="sourceUrl">Source URL</Label>
                <Input id="sourceUrl" type="url" {...register('sourceUrl')} />
                {errors.sourceUrl && (
                  <p className="mt-1 text-xs text-destructive">{errors.sourceUrl.message}</p>
                )}
              </div>

              <div>
                <Label htmlFor="licenseName">License Name</Label>
                <Input
                  id="licenseName"
                  placeholder="e.g., CC-BY-4.0"
                  {...register('licenseName')}
                />
                {errors.licenseName && (
                  <p className="mt-1 text-xs text-destructive">{errors.licenseName.message}</p>
                )}
              </div>

              <div>
                <Label htmlFor="licenseUrl">License URL</Label>
                <Input id="licenseUrl" type="url" {...register('licenseUrl')} />
                {errors.licenseUrl && (
                  <p className="mt-1 text-xs text-destructive">{errors.licenseUrl.message}</p>
                )}
              </div>

              <div className="sm:col-span-2">
                <Label htmlFor="copyrightNotice">Copyright Notice</Label>
                <Input id="copyrightNotice" {...register('copyrightNotice')} />
              </div>
            </div>

            <DialogFooter>
              <Button type="button" variant="outline" onClick={() => setDialogOpen(false)}>
                Cancel
              </Button>
              <Button type="submit" disabled={createMutation.isPending}>
                {createMutation.isPending ? 'Creating...' : 'Create Source'}
              </Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>
    </Card>
  );
}

function SourceItem({ source }: { source: DatasetSourceSummary }) {
  return (
    <li className="rounded-lg border bg-muted/30 p-4">
      <div className="flex items-start justify-between gap-3">
        <div className="flex-1 space-y-1">
          <div className="flex items-center gap-2">
            <h3 className="font-semibold">{source.name}</h3>
            <span className="text-xs text-muted-foreground">v{source.version}</span>
          </div>
          {source.sourceUrl && (
            <a
              href={source.sourceUrl}
              target="_blank"
              rel="noopener noreferrer"
              className="text-xs text-blue-600 hover:underline dark:text-blue-400"
            >
              {source.sourceUrl}
            </a>
          )}
          <div className="flex flex-wrap gap-2 pt-2">
            <span className="inline-flex items-center rounded-md bg-blue-100 px-2 py-1 text-xs font-medium text-blue-700 dark:bg-blue-900/30 dark:text-blue-400">
              {source.licenseName}
            </span>
            <span className="text-xs text-muted-foreground">
              {source.strokeSetCount} stroke sets
            </span>
          </div>
          {source.copyrightNotice && (
            <p className="pt-2 text-xs text-muted-foreground">{source.copyrightNotice}</p>
          )}
        </div>
        <div className="text-right text-xs text-muted-foreground">
          <p>Imported</p>
          <p>{new Date(source.importedAt).toLocaleDateString()}</p>
        </div>
      </div>
    </li>
  );
}
