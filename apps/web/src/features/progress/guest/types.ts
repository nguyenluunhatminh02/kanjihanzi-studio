/**
 * Local types for guest progress sync (PRD section 23).
 */

import type { GuestProgressRecord } from "@kanjihanzi/shared";

/** Sync state for a guest progress record. */
export type SyncState = "pending" | "syncing" | "synced" | "failed";

/** A guest progress record with sync metadata. */
export interface GuestProgressRecordWithSync extends GuestProgressRecord {
  /** Current sync state. */
  syncState: SyncState;
  /** Timestamp when record was created locally. */
  createdAt: string;
  /** Timestamp when record was last updated locally. */
  updatedAt: string;
}

/** Summary of pending sync data for merge confirmation dialog. */
export interface PendingSyncSummary {
  totalRecords: number;
  uniqueCharacters: number;
  oldestRecord: string | null;
  newestRecord: string | null;
}

/** Result of a sync batch operation. */
export interface SyncBatchResult {
  batchId: string;
  importedRecords: number;
  skippedRecords: number;
  success: boolean;
  error?: string;
}

/** Configuration for sync batching. */
export interface SyncConfig {
  /** Maximum records per batch (PRD task: 50/batch). */
  batchSize: number;
  /** Maximum retry attempts for failed batches. */
  maxRetries: number;
  /** Delay between retries in milliseconds. */
  retryDelayMs: number;
}

export const DEFAULT_SYNC_CONFIG: SyncConfig = {
  batchSize: 50,
  maxRetries: 3,
  retryDelayMs: 1000,
};
