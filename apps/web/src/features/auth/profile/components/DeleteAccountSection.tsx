"use client";

/**
 * Delete-account placeholder (PRD section 22.5 Privacy).
 * Confirmation dialog is fully implemented; the destructive API call is a
 * placeholder until DELETE /users/me exists on the backend.
 */

import * as React from "react";
import { Trash2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";

const CONFIRM_PHRASE = "DELETE";

export function DeleteAccountSection() {
  const [open, setOpen] = React.useState(false);
  const [confirmText, setConfirmText] = React.useState("");
  const [status, setStatus] = React.useState<string | null>(null);

  const canConfirm = confirmText.trim().toUpperCase() === CONFIRM_PHRASE;

  const handleOpenChange = (next: boolean) => {
    setOpen(next);
    if (!next) {
      setConfirmText("");
      setStatus(null);
    }
  };

  const handleConfirm = () => {
    if (!canConfirm) return;
    // TODO: Replace with DELETE /users/me once the backend endpoint ships
    // (PRD section 22.5 account deletion process). Until then the dialog
    // confirms the interaction and reports that deletion is not yet wired.
    setStatus(
      "Account deletion is not available yet. This is a placeholder — your account has not been changed."
    );
    setOpen(false);
    setConfirmText("");
  };

  return (
    <Card className="border-destructive/40">
      <CardHeader>
        <CardTitle className="text-destructive">Delete account</CardTitle>
        <CardDescription>
          Permanently remove your account and associated learning data. This
          action cannot be undone once the backend endpoint is enabled.
        </CardDescription>
      </CardHeader>
      <CardContent className="space-y-3">
        <Button
          type="button"
          variant="destructive"
          onClick={() => setOpen(true)}
        >
          <Trash2 className="h-4 w-4" aria-hidden="true" />
          Delete account
        </Button>
        {status ? (
          <p role="status" className="text-sm text-muted-foreground">
            {status}
          </p>
        ) : null}
      </CardContent>

      <Dialog open={open} onOpenChange={handleOpenChange}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Delete your account?</DialogTitle>
            <DialogDescription>
              This will permanently delete your profile, progress and review
              schedule. Type {CONFIRM_PHRASE} to confirm.
            </DialogDescription>
          </DialogHeader>

          <div className="space-y-2">
            <Label htmlFor="delete-confirm">Confirmation phrase</Label>
            <Input
              id="delete-confirm"
              value={confirmText}
              onChange={(event) => setConfirmText(event.target.value)}
              placeholder={CONFIRM_PHRASE}
              autoComplete="off"
              aria-describedby="delete-confirm-hint"
            />
            <p id="delete-confirm-hint" className="text-xs text-muted-foreground">
              Enter {CONFIRM_PHRASE} exactly (case-insensitive) to enable the
              delete button.
            </p>
          </div>

          <DialogFooter>
            <Button
              type="button"
              variant="outline"
              onClick={() => handleOpenChange(false)}
            >
              Cancel
            </Button>
            <Button
              type="button"
              variant="destructive"
              disabled={!canConfirm}
              onClick={handleConfirm}
            >
              Delete account
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </Card>
  );
}
