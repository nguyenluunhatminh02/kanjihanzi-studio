/**
 * Sync service for guest progress (PRD section 23.2).
 *
 * Handles bounded batch sync to POST /progress/sync with stable IDs,
 * marks records as synced only after success, and implements retry
 * logic for failed batches.
 */

import type { SyncProgressRequest, SyncProgressResponse } from "@kanjihanzi/shared";
import { apiClient, ApiClientError } from "@/lib/api/client";
import {
  getAllGuestProgress,
  getGuestProgressBySyncState,
  updateSyncStates,
} from "./indexeddb";
import {
  constructSyncPayload,
  splitIntoBatches,
  validateBatchForSync,
} from "./mergeLogic";
import { isOffline, waitForOnline } from "./offlineDetection";
import {
  DEFAULT_SYNC_CONFIG,
  type SyncBatchResult,
  type SyncConfig,
} from "./types";

/**
 * Sync all pending guest progress records to the server.
 * Batches are processed sequentially. Records are marked as synced
 * only after a successful response from the server.
 */
export async function syncAllPending(
  config: SyncConfig = DEFAULT_SYNC_CONFIG
): Promise<SyncBatchResult[]> {
  if (isOffline()) {
    throw new Error("Cannot sync while offline");
  }

  const pending = await getGuestProgressBySyncState("pending");
  if (pending.length === 0) {
    return [];
  }

  // Validate all pending records before starting sync
  const validation = validateBatchForSync(pending);
  if (!validation.valid) {
    const errorMessages = Array.from(validation.errors.entries())
      .map(([recordId, errors]) => `${recordId}: ${errors.join(", ")}`)
      .join("; ");
    throw new Error(`Invalid records: ${errorMessages}`);
  }

  // Construct sync payload with merge logic
  const batchId = generateBatchId();
  const payload = constructSyncPayload(pending, batchId);

  // Split into batches of configured size
  const recordIds = pending.map((r) => r.recordId);
  const recordIdBatches = splitIntoBatches(recordIds, config.batchSize);
  const payloadBatches = splitIntoBatches(payload.records, config.batchSize);

  const results: SyncBatchResult[] = [];

  // Mark all records as syncing before starting
  await updateSyncStates(recordIds, "syncing");

  for (let i = 0; i < payloadBatches.length; i++) {
    const batch = payloadBatches[i];
    const batchRecordIds = recordIdBatches[i];

    const batchPayload: SyncProgressRequest = {
      batchId: generateBatchId(),
      records: batch,
    };

    try {
      const response = await syncBatchWithRetry(batchPayload, config);

      // Mark records as synced only after success
      await updateSyncStates(batchRecordIds, "synced");

      results.push({
        batchId: batchPayload.batchId,
        importedRecords: response.importedRecords,
        skippedRecords: response.skippedRecords,
        success: true,
      });
    } catch (error) {
      // Mark failed records back to pending for retry
      await updateSyncStates(batchRecordIds, "failed");

      const errorMessage =
        error instanceof ApiClientError
          ? error.message
          : error instanceof Error
            ? error.message
            : "Unknown error";

      results.push({
        batchId: batchPayload.batchId,
        importedRecords: 0,
        skippedRecords: 0,
        success: false,
        error: errorMessage,
      });

      // Stop processing remaining batches on failure
      break;
    }
  }

  return results;
}

/**
 * Retry failed sync records.
 * Resets failed records to pending, then runs syncAllPending.
 */
export async function retryFailedSync(
  config: SyncConfig = DEFAULT_SYNC_CONFIG
): Promise<SyncBatchResult[]> {
  const failed = await getGuestProgressBySyncState("failed");
  if (failed.length === 0) {
    return [];
  }

  const failedIds = failed.map((r) => r.recordId);
  await updateSyncStates(failedIds, "pending");

  return syncAllPending(config);
}

/**
 * Sync a single batch with retry logic.
 */
async function syncBatchWithRetry(
  payload: SyncProgressRequest,
  config: SyncConfig
): Promise<SyncProgressResponse> {
  let lastError: Error | undefined;

  for (let attempt = 0; attempt <= config.maxRetries; attempt++) {
    try {
      // Wait for online if offline
      if (isOffline()) {
        await waitForOnline();
      }

      const response = await apiClient.post<SyncProgressResponse>(
        "/progress/sync",
        payload
      );

      return response;
    } catch (error) {
      lastError = error instanceof Error ? error : new Error(String(error));

      // Don't retry on client errors (4xx) except 429 (rate limit)
      if (error instanceof ApiClientError) {
        const status = error.statusCode;
        if (status >= 400 && status < 500 && status !== 429) {
          throw error;
        }
      }

      // Wait before retry (exponential backoff)
      if (attempt < config.maxRetries) {
        const delay = config.retryDelayMs * Math.pow(2, attempt);
        await sleep(delay);
      }
    }
  }

  throw lastError ?? new Error("Sync failed after maximum retries");
}

/**
 * Generate a UUID for batch identity.
 */
function generateBatchId(): string {
  if (typeof crypto !== "undefined" && crypto.randomUUID) {
    return crypto.randomUUID();
  }
  return "xxxxxxxx-xxxx-4xxx-yxxx-xxxxxxxxxxxx".replace(/[xy]/g, (c) => {
    const r = (Math.random() * 16) | 0;
    const v = c === "x" ? r : (r & 0x3) | 0x8;
    return v.toString(16);
  });
}

/**
 * Sleep for specified milliseconds.
 */
function sleep(ms: number): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

/**
 * Get sync status summary.
 */
export async function getSyncStatus(): Promise<{
  pending: number;
  syncing: number;
  synced: number;
  failed: number;
  isOnline: boolean;
}> {
  const [pending, syncing, synced, failed] = await Promise.all([
    getGuestProgressBySyncState("pending"),
    getGuestProgressBySyncState("syncing"),
    getGuestProgressBySyncState("synced"),
    getGuestProgressBySyncState("failed"),
  ]);

  return {
    pending: pending.length,
    syncing: syncing.length,
    synced: synced.length,
    failed: failed.length,
    isOnline: isOffline() === false,
  };
}
