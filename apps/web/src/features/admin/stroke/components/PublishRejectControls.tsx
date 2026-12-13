/**
 * Publish/reject controls with reason input (PRD 21.5, 21.6).
 */
'use client';

import { useState } from 'react';
import { Button } from '@/components/ui/button';
import { Textarea } from '@/components/ui/textarea';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog';
import { usePublishStrokeData } from '@/lib/api/hooks/useAdmin';
import { useRejectStrokeData } from '../hooks';

interface PublishRejectControlsProps {
  strokeSetId: string;
  currentStatus: string;
  onStatusChange?: () => void;
}

export function PublishRejectControls({
  strokeSetId,
  currentStatus,
  onStatusChange,
}: PublishRejectControlsProps) {
  const [rejectDialogOpen, setRejectDialogOpen] = useState(false);
  const [rejectReason, setRejectReason] = useState('');

  const publishMutation = usePublishStrokeData(strokeSetId);
  const rejectMutation = useRejectStrokeData(strokeSetId);

  const handlePublish = async () => {
    try {
      await publishMutation.mutateAsync();
      onStatusChange?.();
    } catch (error) {
      console.error('Publish failed:', error);
    }
  };

  const handleReject = async () => {
    if (!rejectReason.trim()) return;

    try {
      await rejectMutation.mutateAsync(rejectReason);
      setRejectDialogOpen(false);
      setRejectReason('');
      onStatusChange?.();
    } catch (error) {
      console.error('Reject failed:', error);
    }
  };

  const canPublish = currentStatus === 'REVIEWED' || currentStatus === 'VERIFIED';
  const canReject = currentStatus !== 'REJECTED';

  return (
    <>
      <div className="flex gap-2">
        <Button
          onClick={handlePublish}
          disabled={!canPublish || publishMutation.isPending}
          className="bg-emerald-600 hover:bg-emerald-700"
        >
          {publishMutation.isPending ? 'Publishing...' : 'Publish'}
        </Button>
        <Button
          variant="outline"
          onClick={() => setRejectDialogOpen(true)}
          disabled={!canReject || rejectMutation.isPending}
          className="text-destructive hover:bg-destructive/10"
        >
          Reject
        </Button>
      </div>

      <Dialog open={rejectDialogOpen} onOpenChange={setRejectDialogOpen}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Reject Stroke Data</DialogTitle>
            <DialogDescription>
              Provide a reason for rejection. This will be logged for audit purposes.
            </DialogDescription>
          </DialogHeader>

          <div className="space-y-4">
            <div>
              <Textarea
                placeholder="Reason for rejection..."
                value={rejectReason}
                onChange={(e) => setRejectReason(e.target.value)}
                className="min-h-[100px]"
              />
            </div>
          </div>

          <DialogFooter>
            <Button
              variant="outline"
              onClick={() => setRejectDialogOpen(false)}
            >
              Cancel
            </Button>
            <Button
              variant="destructive"
              onClick={handleReject}
              disabled={!rejectReason.trim() || rejectMutation.isPending}
            >
              {rejectMutation.isPending ? 'Rejecting...' : 'Confirm Rejection'}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </>
  );
}
