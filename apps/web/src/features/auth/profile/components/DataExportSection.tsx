"use client";

/**
 * Data export section (PRD section 22.5 Privacy).
 * Downloads the signed-in learner's profile and progress as a JSON file.
 * Client-side export; no dedicated server export endpoint yet.
 */

import * as React from "react";
import { Download } from "lucide-react";
import { Button } from "@/components/ui/button";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { useExportProfileData } from "../hooks";

export function DataExportSection() {
  const { exportData, isExporting, error } = useExportProfileData();

  return (
    <Card>
      <CardHeader>
        <CardTitle>Export your data</CardTitle>
        <CardDescription>
          Download a JSON file containing your profile and learning progress
          (summary, character states and lesson completions). Keep it as a
          backup or move it elsewhere.
        </CardDescription>
      </CardHeader>
      <CardContent className="space-y-3">
        <Button
          type="button"
          variant="outline"
          loading={isExporting}
          disabled={isExporting}
          onClick={() => {
            void exportData();
          }}
        >
          <Download className="h-4 w-4" aria-hidden="true" />
          Download JSON export
        </Button>
        {error ? (
          <p role="alert" className="text-sm text-destructive">
            {error}
          </p>
        ) : null}
        <p className="text-xs text-muted-foreground">
          Export includes only data owned by your account. Raw handwriting
          samples are not stored or exported.
        </p>
      </CardContent>
    </Card>
  );
}
