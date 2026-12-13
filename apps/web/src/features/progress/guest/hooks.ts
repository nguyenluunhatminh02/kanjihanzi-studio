"use client";

/**
 * React hooks for guest progress management (PRD section 23).
 * Provides hooks for saving guest progress, syncing, and observing
 * sync state.
 */

import * as React from "react";
import type { GuestProgressRecord } from "@kanjihanzi/shared";
import {
  getAllGuestProgress,
  getGuestProgressBySyncState,
  getSyncStateCounts,
  hasPendingSync,
  saveGuestProgress,
} from "./indexeddb";
import { syncAllPending, retryFailedSync, getSyncStatus } from "./syncService";
import { isOnline, onConnectivityChange } from "./offlineDetection";
import type {
  GuestProgressRecordWithSync,
  PendingSyncSummary,
  SyncBatchResult,
  SyncConfig,
  SyncState,
} from "./types";
import { DEFAULT_SYNC_CONFIG } from "./types";

/**
 * Hook to save a guest progress record.
 * Returns a function that saves the record and returns the saved result.
 */
export function useSaveGuestProgress() {
  const [isSaving, setIsSaving] = React.useState(false);
  const [error, setError] = React.useState<Error | null>(null);

  const save = React.useCallback(
    async (
      record: Omit<GuestProgressRecordWithSync, "syncState" | "createdAt" | "updatedAt"> & {
        recordId?: string;
      }
    ): Promise<GuestProgressRecordWithSync> => {
      setIsSaving(true);
      setError(null);
      try {
        const result = await saveGuestProgress(record);
        return result;
      } catch (err) {
        const error = err instanceof Error ? err : new Error(String(err));
        setError(error);
        throw error;
      } finally {
        setIsSaving(false);
      }
    },
    []
  );

  return { save, isSaving, error };
}

/**
 * Hook to get pending sync summary for merge confirmation dialog.
 */
export function usePendingSyncSummary(): {
  summary: PendingSyncSummary | null;
  isLoading: boolean;
  refresh: () => Promise<void>;
} {
  const [summary, setSummary] = React.useState<PendingSyncSummary | null>(null);
  const [isLoading, setIsLoading] = React.useState(true);

  const refresh = React.useCallback(async () => {
    setIsLoading(true);
    try {
      const pending = await getGuestProgressBySyncState("pending");
      if (pending.length === 0) {
        setSummary(null);
        return;
      }

      const uniqueCharacters = new Set(pending.map((r) => r.characterId));
      const timestamps = pending.map((r) => r.lastPracticedAt).sort();

      setSummary({
        totalRecords: pending.length,
        uniqueCharacters: uniqueCharacters.size,
        oldestRecord: timestamps[0] ?? null,
        newestRecord: timestamps[timestamps.length - 1] ?? null,
      });
    } finally {
      setIsLoading(false);
    }
  }, []);

  React.useEffect(() => {
    refresh();
  }, [refresh]);

  return { summary, isLoading, refresh };
}

/**
 * Hook to manage sync operations.
 * Provides sync, retry, and status tracking.
 */
export function useSyncProgress(config: SyncConfig = DEFAULT_SYNC_CONFIG): {
  sync: () => Promise<SyncBatchResult[]>;
  retry: () => Promise<SyncBatchResult[]>;
  isSyncing: boolean;
  lastResults: SyncBatchResult[] | null;
  error: Error | null;
  status: {
    pending: number;
    syncing: number;
    synced: number;
    failed: number;
    isOnline: boolean;
  } | null;
  refreshStatus: () => Promise<void>;
} {
  const [isSyncing, setIsSyncing] = React.useState(false);
  const [lastResults, setLastResults] = React.useState<SyncBatchResult[] | null>(
    null
  );
  const [error, setError] = React.useState<Error | null>(null);
  const [status, setStatus] = React.useState<{
    pending: number;
    syncing: number;
    synced: number;
    failed: number;
    isOnline: boolean;
  } | null>(null);

  const refreshStatus = React.useCallback(async () => {
    try {
      const s = await getSyncStatus();
      setStatus(s);
    } catch {
      // Ignore status refresh errors
    }
  }, []);

  React.useEffect(() => {
    refreshStatus();
  }, [refreshStatus]);

  const sync = React.useCallback(async (): Promise<SyncBatchResult[]> => {
    setIsSyncing(true);
    setError(null);
    try {
      const results = await syncAllPending(config);
      setLastResults(results);
      await refreshStatus();
      return results;
    } catch (err) {
      const error = err instanceof Error ? err : new Error(String(err));
      setError(error);
      throw error;
    } finally {
      setIsSyncing(false);
    }
  }, [config, refreshStatus]);

  const retry = React.useCallback(async (): Promise<SyncBatchResult[]> => {
    setIsSyncing(true);
    setError(null);
    try {
      const results = await retryFailedSync(config);
      setLastResults(results);
      await refreshStatus();
      return results;
    } catch (err) {
      const error = err instanceof Error ? err : new Error(String(err));
      setError(error);
      throw error;
    } finally {
      setIsSyncing(false);
    }
  }, [config, refreshStatus]);

  return { sync, retry, isSyncing, lastResults, error, status, refreshStatus };
}

/**
 * Hook to observe online/offline status.
 */
export function useOnlineStatus(): boolean {
  const [online, setOnline] = React.useState(() => isOnline());

  React.useEffect(() => {
    const unsubscribe = onConnectivityChange(setOnline);
    return unsubscribe;
  }, []);

  return online;
}

/**
 * Hook to get all guest progress records.
 */
export function useGuestProgress(): {
  records: GuestProgressRecordWithSync[];
  isLoading: boolean;
  refresh: () => Promise<void>;
} {
  const [records, setRecords] = React.useState<GuestProgressRecordWithSync[]>([]);
  const [isLoading, setIsLoading] = React.useState(true);

  const refresh = React.useCallback(async () => {
    setIsLoading(true);
    try {
      const all = await getAllGuestProgress();
      setRecords(all);
    } finally {
      setIsLoading(false);
    }
  }, []);

  React.useEffect(() => {
    refresh();
  }, [refresh]);

  return { records, isLoading, refresh };
}

/**
 * Hook to get sync state counts.
 */
export function useSyncStateCounts(): {
  counts: Record<SyncState, number>;
  isLoading: boolean;
  refresh: () => Promise<void>;
} {
  const [counts, setCounts] = React.useState<Record<SyncState, number>>({
    pending: 0,
    syncing: 0,
    synced: 0,
    failed: 0,
  });
  const [isLoading, setIsLoading] = React.useState(true);

  const refresh = React.useCallback(async () => {
    setIsLoading(true);
    try {
      const c = await getSyncStateCounts();
      setCounts(c);
    } finally {
      setIsLoading(false);
    }
  }, []);

  React.useEffect(() => {
    refresh();
  }, [refresh]);

  return { counts, isLoading, refresh };
}

/**
 * Hook to check if there are pending records to sync.
 */
export function useHasPendingSync(): {
  hasPending: boolean;
  isLoading: boolean;
  refresh: () => Promise<void>;
} {
  const [hasPending, setHasPending] = React.useState(false);
  const [isLoading, setIsLoading] = React.useState(true);

  const refresh = React.useCallback(async () => {
    setIsLoading(true);
    try {
      const result = await hasPendingSync();
      setHasPending(result);
    } finally {
      setIsLoading(false);
    }
  }, []);

  React.useEffect(() => {
    refresh();
  }, [refresh]);

  return { hasPending, isLoading, refresh };
}
