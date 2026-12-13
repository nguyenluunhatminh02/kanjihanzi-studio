'use client';

/**
 * Stroke-set detail page (PRD 20.9, 21.4–21.6).
 *
 * Per-asset workflow: canvas preview with stroke numbers and animation,
 * server validation report, publish / reject with reason, and full version
 * history showing superseded assets.
 */

import Link from 'next/link';
import { useParams } from 'next/navigation';
import { useMemo, useState } from 'react';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from '@/components/ui/card';
import { Skeleton } from '@/components/ui/skeleton';
import type {
  StrokeDataValidationIssue,
  ValidateStrokeDataResponse,
} from '@kanjihanzi/shared';
import { apiClient } from '@/lib/api/client';
import {
  usePublishStrokeData,
  useValidateStrokeData,
} from '@/lib/api/hooks/useAdmin';
import { useAdminStrokeData } from '@/lib/api/hooks/useAdmin';
import { StrokePreviewCanvas } from '@/features/admin/stroke/components/StrokePreviewCanvas';
import { ValidationReport } from '@/features/admin/stroke/components/ValidationReport';
import { PublishRejectControls } from '@/features/admin/stroke/components/PublishRejectControls';
import { VersionHistory } from '@/features/admin/stroke/components/VersionHistory';
import { useStrokeGeometry } from '@/features/admin/stroke/hooks';

export default function StrokeSetDetailPage() {
  const params = useParams<{ id: string }>();
  const strokeSetId = params?.id ?? '';

  const { data: datasets, isLoading: listLoading, refetch } = useAdminStrokeData();
  const summary = useMemo(
    () => datasets?.find((item) => item.strokeSetId === strokeSetId),
    [datasets, strokeSetId]
  );

  const { data: geometry, isLoading: geometryLoading, error: geometryError } =
    useStrokeGeometry(strokeSetId);

  const validateMutation = useValidateStrokeData(strokeSetId);
  const publishMutation = usePublishStrokeData(strokeSetId);

  const [serverReport, setServerReport] =
    useState<ValidateStrokeDataResponse | null>(null);

  const characterStrokeData = useMemo(() => {
    if (!geometry) return null;
    return {
      characterId: geometry.characterId,
      scriptVariant: summary?.scriptVariant ?? 'JAPANESE_KANJI',
      writingStandard: summary?.writingStandard ?? '',
      datasetVersion: summary?.datasetVersion ?? '',
      coordinateSystem: geometry.coordinateSystem,
      strokeCount: geometry.strokes.length,
      strokes: geometry.strokes.map((stroke) => ({
        index: stroke.index,
        centerline: stroke.centerline,
        startAnchor: stroke.startAnchor,
        endAnchor: stroke.endAnchor,
        directionVerified: stroke.directionVerified,
        qualityStatus: 'UNVERIFIED' as const,
      })),
    };
  }, [geometry, summary]);

  const handleValidate = async () => {
    try {
      const result = await validateMutation.mutateAsync();
      // Accept both envelope ({ data }) and bare payloads from the API.
      const payload = (result as { data?: ValidateStrokeDataResponse }).data ??
        (result as unknown as ValidateStrokeDataResponse);
      setServerReport(payload);
      void refetch();
    } catch (error) {
      setServerReport({
        strokeSetId,
        valid: false,
        issues: [
          {
            code: 'VALIDATION_REQUEST_FAILED',
            message:
              error instanceof Error
                ? error.message
                : 'Validation request failed',
          } satisfies StrokeDataValidationIssue,
        ],
      });
    }
  };

  if (listLoading) {
    return (
      <div className="space-y-4">
        <Skeleton className="h-8 w-64" />
        <Skeleton className="h-64 w-full" />
      </div>
    );
  }

  if (!strokeSetId) {
    return <p className="text-sm text-muted-foreground">No stroke set specified.</p>;
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <nav aria-label="Breadcrumb" className="mb-2 text-sm text-muted-foreground">
            <Link href="/admin/stroke-data" className="hover:text-foreground">
              Stroke Data
            </Link>
            <span aria-hidden="true"> / </span>
            <span className="font-medium text-foreground">
              {summary?.glyph ?? strokeSetId.slice(0, 8)}
            </span>
          </nav>
          <h2 className="text-2xl font-bold tracking-tight">
            {summary ? (
              <>
                <span className="mr-2 text-3xl">{summary.glyph}</span>
                {summary.writingStandard}
              </>
            ) : (
              'Stroke asset'
            )}
          </h2>
          <p className="text-sm text-muted-foreground">
            {summary
              ? `${summary.sourceName} · v${summary.datasetVersion} · ${summary.characterId}`
              : strokeSetId}
          </p>
        </div>
        <div className="flex flex-col items-end gap-2">
          {summary && (
            <Badge
              variant={
                summary.status === 'PUBLISHED'
                  ? 'success'
                  : summary.status === 'REJECTED'
                    ? 'destructive'
                    : summary.status === 'SUPERSEDED'
                      ? 'warning'
                      : 'secondary'
              }
            >
              {summary.status}
            </Badge>
          )}
          {summary && (
            <PublishRejectControls
              strokeSetId={strokeSetId}
              currentStatus={summary.status}
              onStatusChange={() => refetch()}
            />
          )}
        </div>
      </div>

      <div className="grid gap-6 lg:grid-cols-2">
        <div className="space-y-6">
          <Card>
            <CardHeader>
              <CardTitle className="text-base">Asset preview</CardTitle>
              <CardDescription>
                Centerlines with stroke numbers (FR-017) and stroke-order
                animation (FR-016–FR-021).
              </CardDescription>
            </CardHeader>
            <CardContent>
              {geometryLoading && (
                <div className="space-y-2">
                  <Skeleton className="aspect-square w-full max-w-md" />
                  <Skeleton className="h-4 w-2/3" />
                </div>
              )}
              {!geometryLoading && geometryError && (
                <div className="space-y-2">
                  <p className="text-sm text-destructive">
                    Failed to load stroke geometry:{' '}
                    {geometryError instanceof Error
                      ? geometryError.message
                      : 'unknown error'}
                    . The GET /admin/stroke-data/:id/geometry endpoint may not be
                    implemented yet.
                  </p>
                </div>
              )}
              {!geometryLoading && !geometryError && characterStrokeData && (
                <StrokePreviewCanvas
                  strokeData={characterStrokeData}
                  glyph={summary?.glyph}
                />
              )}
              {!geometryLoading && !geometryError && !characterStrokeData && (
                <p className="text-sm text-muted-foreground">
                  No geometry stored for this asset yet.
                </p>
              )}
            </CardContent>
          </Card>

          <Card>
            <CardHeader>
              <CardTitle className="text-base">Validation</CardTitle>
              <CardDescription>
                Data quality checks per PRD 21.4. The server re-runs the full
                suite before review.
              </CardDescription>
            </CardHeader>
            <CardContent className="space-y-4">
              <Button
                onClick={handleValidate}
                disabled={validateMutation.isPending}
              >
                {validateMutation.isPending
                  ? 'Validating…'
                  : 'Run validation'}
              </Button>
              {serverReport && (
                <ValidationReport
                  issues={serverReport.issues}
                  valid={serverReport.valid}
                />
              )}
              {!serverReport && (
                <p className="text-sm text-muted-foreground">
                  No validation run yet for this asset.
                </p>
              )}
            </CardContent>
          </Card>
        </div>

        <div className="space-y-6">
          <Card>
            <CardHeader>
              <CardTitle className="text-base">Asset metadata</CardTitle>
            </CardHeader>
            <CardContent>
              <dl className="grid grid-cols-1 gap-x-4 gap-y-2 text-sm sm:grid-cols-2">
                <div>
                  <dt className="text-muted-foreground">Stroke set ID</dt>
                  <dd className="font-mono text-xs break-all">{strokeSetId}</dd>
                </div>
                <div>
                  <dt className="text-muted-foreground">Character ID</dt>
                  <dd className="font-mono text-xs break-all">
                    {summary?.characterId ?? '—'}
                  </dd>
                </div>
                <div>
                  <dt className="text-muted-foreground">Script variant</dt>
                  <dd>{summary?.scriptVariant ?? '—'}</dd>
                </div>
                <div>
                  <dt className="text-muted-foreground">Writing standard</dt>
                  <dd>{summary?.writingStandard ?? '—'}</dd>
                </div>
                <div>
                  <dt className="text-muted-foreground">Dataset version</dt>
                  <dd>{summary?.datasetVersion ?? '—'}</dd>
                </div>
                <div>
                  <dt className="text-muted-foreground">Source</dt>
                  <dd>{summary?.sourceName ?? '—'}</dd>
                </div>
                <div>
                  <dt className="text-muted-foreground">Created</dt>
                  <dd>
                    {summary
                      ? new Date(summary.createdAt).toLocaleString()
                      : '—'}
                  </dd>
                </div>
                <div>
                  <dt className="text-muted-foreground">Published</dt>
                  <dd>
                    {summary?.publishedAt
                      ? new Date(summary.publishedAt).toLocaleString()
                      : '—'}
                  </dd>
                </div>
              </dl>
            </CardContent>
          </Card>

          {summary && (
            <VersionHistory
              characterId={summary.characterId}
              scriptVariant={summary.scriptVariant}
            />
          )}
        </div>
      </div>
    </div>
  );
}
