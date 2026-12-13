"use client";

/**
 * Merge confirmation dialog shown after user login (PRD section 23.2 step 3).
 * Displays counts of pending guest progress records and asks for confirmation
 * before syncing.
 */

import * as React from "react";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import type { PendingSyncSummary } from "./types";

export interface MergeConfirmationDialogProps {
  /** Whether the dialog is open. */
  open: boolean;
  /** Callback when dialog open state changes. */
  onOpenChange: (open: boolean) => void;
  /** Summary of pending sync data. */
  summary: PendingSyncSummary | null;
  /** Callback when user confirms sync. */
  onConfirm: () => Promise<void>;
  /** Callback when user declines sync. */
  onDecline: () => void;
  /** Whether sync is currently in progress. */
  isSyncing?: boolean;
}

/**
 * Dialog that asks the user to confirm merging guest progress
 * into their account after login.
 */
export function MergeConfirmationDialog({
  open,
  onOpenChange,
  summary,
  onConfirm,
  onDecline,
  isSyncing = false,
}: MergeConfirmationDialogProps) {
  const handleConfirm = async () => {
    try {
      await onConfirm();
      onOpenChange(false);
    } catch {
      // Error handling is done in the parent component
      // Keep dialog open so user can retry
    }
  };

  if (!summary || summary.totalRecords === 0) {
    return null;
  }

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>Merge Guest Progress</DialogTitle>
          <DialogDescription>
            We found {summary.totalRecords} progress{" "}
            {summary.totalRecords === 1 ? "record" : "records"} saved on this
            device while you were practicing as a guest. Would you like to merge
            them into your account?
          </DialogDescription>
        </DialogHeader>

        <div className="space-y-4">
          <div className="rounded-lg border p-4">
            <h3 className="mb-2 text-sm font-medium">Summary</h3>
            <ul className="space-y-1 text-sm text-muted-foreground">
              <li>
                Total records:{" "}
                <span className="font-medium text-foreground">
                  {summary.totalRecords}
                </span>
              </li>
              <li>
                Unique characters:{" "}
                <span className="font-medium text-foreground">
                  {summary.uniqueCharacters}
                </span>
              </li>
              {summary.oldestRecord && (
                <li>
                  Oldest:{" "}
                  <span className="font-medium text-foreground">
                    {new Date(summary.oldestRecord).toLocaleDateString()}
                  </span>
                </li>
              )}
              {summary.newestRecord && (
                <li>
                  Newest:{" "}
                  <span className="font-medium text-foreground">
                    {new Date(summary.newestRecord).toLocaleDateString()}
                  </span>
                </li>
              )}
            </ul>
          </div>

          <p className="text-sm text-muted-foreground">
            Your guest progress will be merged with any existing progress on
            your account. Practice counts will be combined, best scores will be
            kept as the highest value, and lesson completions will be preserved.
          </p>
        </div>

        <DialogFooter>
          <Button variant="outline" onClick={onDecline} disabled={isSyncing}>
            Not Now
          </Button>
          <Button onClick={handleConfirm} disabled={isSyncing}>
            {isSyncing ? "Syncing..." : "Merge Progress"}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
