/**
 * Validation report display (PRD 21.4).
 * Shows validation issues with severity and stroke-level details.
 */
'use client';

import type { StrokeDataValidationIssue } from '@kanjihanzi/shared';
import { Badge } from '@/components/ui/badge';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';

interface ValidationReportProps {
  issues: StrokeDataValidationIssue[];
  valid: boolean;
}

const ISSUE_SEVERITY: Record<string, 'error' | 'warning' | 'info'> = {
  STROKE_COUNT_MISMATCH: 'error',
  EMPTY_CENTERLINE: 'error',
  MISSING_ANCHORS: 'error',
  COORDINATES_OUT_OF_BOUNDS: 'error',
  INVALID_COORDINATE_SYSTEM: 'error',
  STROKE_INDEX_MISMATCH: 'warning',
  MALFORMED_OUTLINE: 'warning',
  INVALID_DIRECTION_STATUS: 'warning',
  MISSING_LANGUAGE_OR_SCRIPT: 'error',
  INVALID_UNICODE_SEQUENCE: 'error',
};

export function ValidationReport({ issues, valid }: ValidationReportProps) {
  if (valid && issues.length === 0) {
    return (
      <Card className="border-emerald-500/50 bg-emerald-50 dark:bg-emerald-950/20">
        <CardHeader>
          <CardTitle className="flex items-center gap-2 text-emerald-700 dark:text-emerald-400">
            <svg
              className="h-5 w-5"
              fill="none"
              viewBox="0 0 24 24"
              stroke="currentColor"
              strokeWidth={2}
            >
              <path
                strokeLinecap="round"
                strokeLinejoin="round"
                d="M9 12l2 2 4-4m6 2a9 9 0 11-18 0 9 9 0 0118 0z"
              />
            </svg>
            Validation Passed
          </CardTitle>
        </CardHeader>
        <CardContent>
          <p className="text-sm text-muted-foreground">
            All PRD 21.4 quality checks passed. Ready for review and publishing.
          </p>
        </CardContent>
      </Card>
    );
  }

  const errorCount = issues.filter(
    (i) => ISSUE_SEVERITY[i.code] === 'error'
  ).length;
  const warningCount = issues.filter(
    (i) => ISSUE_SEVERITY[i.code] === 'warning'
  ).length;

  return (
    <Card className="border-destructive/50">
      <CardHeader>
        <CardTitle className="flex items-center justify-between">
          <span className="flex items-center gap-2 text-destructive">
            <svg
              className="h-5 w-5"
              fill="none"
              viewBox="0 0 24 24"
              stroke="currentColor"
              strokeWidth={2}
            >
              <path
                strokeLinecap="round"
                strokeLinejoin="round"
                d="M12 9v2m0 4h.01m-6.938 4h13.856c1.54 0 2.502-1.667 1.732-3L13.732 4c-.77-1.333-2.694-1.333-3.464 0L3.34 16c-.77 1.333.192 3 1.732 3z"
              />
            </svg>
            Validation Failed
          </span>
          <div className="flex gap-2">
            {errorCount > 0 && (
              <Badge variant="destructive">{errorCount} errors</Badge>
            )}
            {warningCount > 0 && (
              <Badge variant="warning">{warningCount} warnings</Badge>
            )}
          </div>
        </CardTitle>
      </CardHeader>
      <CardContent>
        <ul className="space-y-3">
          {issues.map((issue, index) => {
            const severity = ISSUE_SEVERITY[issue.code] || 'warning';
            const badgeVariant =
              severity === 'error'
                ? 'destructive'
                : severity === 'warning'
                ? 'warning'
                : 'secondary';

            return (
              <li
                key={index}
                className="rounded-lg border border-border bg-muted/30 p-3"
              >
                <div className="flex items-start justify-between gap-3">
                  <div className="flex-1">
                    <div className="flex items-center gap-2">
                      <Badge variant={badgeVariant} className="text-xs">
                        {issue.code}
                      </Badge>
                      {issue.strokeIndex !== undefined && (
                        <span className="text-xs text-muted-foreground">
                          Stroke #{issue.strokeIndex + 1}
                        </span>
                      )}
                    </div>
                    <p className="mt-1 text-sm">{issue.message}</p>
                  </div>
                </div>
              </li>
            );
          })}
        </ul>
      </CardContent>
    </Card>
  );
}
