/**
 * Version history for a stroke asset (PRD 21.5).
 *
 * Lists every version of a character's stroke set, highlighting the current
 * published version and marking superseded attempts.
 */
"use client";

import { Badge } from "@/components/ui/badge";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Skeleton } from "@/components/ui/skeleton";
import { useStrokeSetVersions } from "../hooks";
import type { StrokeSetVersion } from "../api";

const STATUS_BADGE: Record<
  StrokeSetVersion["qualityStatus"],
  { variant: "success" | "secondary" | "warning" | "destructive" | "outline"; label: string }
> = {
  PUBLISHED: { variant: "success", label: "Published" },
  REVIEWED: { variant: "secondary", label: "Reviewed" },
  IMPORTED: { variant: "outline", label: "Imported" },
  DRAFT: { variant: "outline", label: "Draft" },
  VALIDATING: { variant: "warning", label: "Validating" },
  REJECTED: { variant: "destructive", label: "Rejected" },
  SUPERSEDED: { variant: "warning", label: "Superseded" },
};

export interface VersionHistoryProps {
  characterId: string;
  scriptVariant: string;
}

export function VersionHistory({ characterId, scriptVariant }: VersionHistoryProps) {
  const { data, isLoading, isError, error } = useStrokeSetVersions(
    characterId,
    scriptVariant
  );

  return (
    <Card>
      <CardHeader>
        <CardTitle className="text-base">Version history</CardTitle>
        <CardDescription>
          Published assets are immutable; a corrected asset creates a new version and
          supersedes the previous one (PRD 21.5).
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
          <p className="text-sm text-destructive">
            Failed to load version history:{" "}
            {error instanceof Error ? error.message : "unknown error"}. The
            GET /admin/stroke-data/versions endpoint may not be implemented yet.
          </p>
        )}

        {!isLoading && !isError && (data?.length ?? 0) === 0 && (
          <p className="text-sm text-muted-foreground">
            No versions recorded for this character yet.
          </p>
        )}

        {!isLoading && !isError && data && data.length > 0 && (
          <ol className="space-y-2">
            {data.map((version) => {
              const badge = STATUS_BADGE[version.qualityStatus] ?? {
                variant: "outline" as const,
                label: version.qualityStatus,
              };
              const isSuperseded =
                version.qualityStatus === "SUPERSEDED" ||
                (!version.isCurrent && version.supersededBy !== undefined);

              return (
                <li
                  key={version.id}
                  className={`flex flex-wrap items-center justify-between gap-2 rounded-lg border p-3 text-sm ${
                    version.isCurrent
                      ? "border-emerald-500/50 bg-emerald-50 dark:bg-emerald-950/20"
                      : isSuperseded
                        ? "bg-muted/40 opacity-80"
                        : ""
                  }`}
                >
                  <div className="min-w-0 space-y-0.5">
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="font-medium">v{version.datasetVersion}</span>
                      <Badge variant={badge.variant}>{badge.label}</Badge>
                      {version.isCurrent && (
                        <Badge variant="success">Current</Badge>
                      )}
                    </div>
                    <p className="text-xs text-muted-foreground">
                      Imported {new Date(version.createdAt).toLocaleString()}
                      {version.supersededBy && (
                        <>
                          {" · superseded by "}
                          <code className="text-[11px]">
                            {version.supersededBy.slice(0, 8)}
                          </code>
                        </>
                      )}
                    </p>
                  </div>
                  <span className="font-mono text-xs text-muted-foreground">
                    {version.id.slice(0, 8)}…
                  </span>
                </li>
              );
            })}
          </ol>
        )}
      </CardContent>
    </Card>
  );
}
