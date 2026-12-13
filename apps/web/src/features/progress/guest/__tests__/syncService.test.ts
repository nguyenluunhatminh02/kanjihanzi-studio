/**
 * Unit tests for sync service (PRD section 23.2).
 * Tests batch construction, retry logic, and state transitions.
 */

import { describe, it, expect, vi, beforeEach, afterEach } from "vitest";
import type { SyncProgressRequest, SyncProgressResponse } from "@kanjihanzi/shared";

// Use vi.hoisted to define mocks before vi.mock hoisting
const { mockGetGuestProgressBySyncState, mockUpdateSyncStates, mockGetAllGuestProgress, mockPost, mockIsOnline, mockWaitForOnline } = vi.hoisted(() => ({
  mockGetGuestProgressBySyncState: vi.fn(),
  mockUpdateSyncStates: vi.fn(),
  mockGetAllGuestProgress: vi.fn(),
  mockPost: vi.fn(),
  mockIsOnline: vi.fn(),
  mockWaitForOnline: vi.fn(),
}));

vi.mock("../indexeddb", () => ({
  getGuestProgressBySyncState: mockGetGuestProgressBySyncState,
  updateSyncStates: mockUpdateSyncStates,
  getAllGuestProgress: mockGetAllGuestProgress,
}));

vi.mock("@/lib/api/client", () => ({
  apiClient: {
    post: mockPost,
  },
  ApiClientError: class ApiClientError extends Error {
    statusCode: number;
    error: string;
    details?: Record<string, unknown>;
    constructor(
      statusCode: number,
      error: string,
      message: string,
      details?: Record<string, unknown>
    ) {
      super(message);
      this.statusCode = statusCode;
      this.error = error;
      this.details = details;
    }
  },
}));

vi.mock("../offlineDetection", () => ({
  isOnline: mockIsOnline,
  isOffline: () => !mockIsOnline(),
  waitForOnline: mockWaitForOnline,
}));

import { syncAllPending, retryFailedSync, getSyncStatus } from "../syncService";

function makePendingRecord(overrides: Record<string, unknown> = {}) {
  return {
    recordId: overrides.recordId ?? "rec-1",
    schemaVersion: 1,
    characterId: overrides.characterId ?? "char-1",
    practiceCount: overrides.practiceCount ?? 1,
    successfulCount: overrides.successfulCount ?? 1,
    bestScore: overrides.bestScore ?? 80,
    lastPracticedAt: overrides.lastPracticedAt ?? "2026-01-01T00:00:00.000Z",
    lessonCompleted: overrides.lessonCompleted ?? false,
    syncState: "pending",
    createdAt: "2026-01-01T00:00:00.000Z",
    updatedAt: "2026-01-01T00:00:00.000Z",
  };
}

describe("syncService", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    mockIsOnline.mockReturnValue(true);
    mockWaitForOnline.mockResolvedValue(undefined);
  });

  afterEach(() => {
    vi.restoreAllMocks();
  });

  describe("syncAllPending", () => {
    it("throws when offline", async () => {
      mockIsOnline.mockReturnValue(false);

      await expect(syncAllPending()).rejects.toThrow(
        "Cannot sync while offline"
      );
    });

    it("returns empty array when no pending records", async () => {
      mockGetGuestProgressBySyncState.mockResolvedValue([]);

      const results = await syncAllPending();

      expect(results).toEqual([]);
      expect(mockPost).not.toHaveBeenCalled();
    });

    it("syncs pending records successfully", async () => {
      const pending = [
        makePendingRecord({ recordId: "a", characterId: "c1" }),
        makePendingRecord({ recordId: "b", characterId: "c2" }),
      ];

      mockGetGuestProgressBySyncState.mockResolvedValue(pending);
      mockUpdateSyncStates.mockResolvedValue(undefined);

      const response: SyncProgressResponse = {
        batchId: "batch-1",
        importedRecords: 2,
        skippedRecords: 0,
        characters: [],
        lessons: [],
      };

      mockPost.mockResolvedValue(response);

      const results = await syncAllPending();

      expect(results).toHaveLength(1);
      expect(results[0].success).toBe(true);
      expect(results[0].importedRecords).toBe(2);
      expect(mockPost).toHaveBeenCalledTimes(1);
      expect(mockUpdateSyncStates).toHaveBeenCalledWith(
        ["a", "b"],
        "syncing"
      );
      expect(mockUpdateSyncStates).toHaveBeenCalledWith(
        ["a", "b"],
        "synced"
      );
    });

    it("marks records as failed on sync error", async () => {
      const pending = [makePendingRecord({ recordId: "a" })];
      mockGetGuestProgressBySyncState.mockResolvedValue(pending);
      mockUpdateSyncStates.mockResolvedValue(undefined);
      mockPost.mockRejectedValue(new Error("Network error"));

      const results = await syncAllPending({ batchSize: 50, maxRetries: 0, retryDelayMs: 0 });

      expect(results).toHaveLength(1);
      expect(results[0].success).toBe(false);
      expect(results[0].error).toBe("Network error");
      expect(mockUpdateSyncStates).toHaveBeenCalledWith(["a"], "syncing");
      expect(mockUpdateSyncStates).toHaveBeenCalledWith(["a"], "failed");
    });

    it("does not mark as synced on client error", async () => {
      const pending = [makePendingRecord({ recordId: "a" })];
      mockGetGuestProgressBySyncState.mockResolvedValue(pending);
      mockUpdateSyncStates.mockResolvedValue(undefined);

      const clientError = Object.assign(new Error("Bad Request"), {
        statusCode: 400,
      });
      // Make it an ApiClientError instance
      const { ApiClientError } = await import("@/lib/api/client");
      const error = new ApiClientError(400, "Bad Request", "Validation failed");
      mockPost.mockRejectedValue(error);

      const results = await syncAllPending({ batchSize: 50, maxRetries: 3, retryDelayMs: 0 });

      expect(results).toHaveLength(1);
      expect(results[0].success).toBe(false);
      expect(mockUpdateSyncStates).toHaveBeenCalledWith(["a"], "failed");
      // Should not retry on 4xx
      expect(mockPost).toHaveBeenCalledTimes(1);
    });
  });

  describe("retryFailedSync", () => {
    it("returns empty array when no failed records", async () => {
      mockGetGuestProgressBySyncState.mockResolvedValue([]);

      const results = await retryFailedSync();

      expect(results).toEqual([]);
      expect(mockUpdateSyncStates).not.toHaveBeenCalled();
    });

    it("resets failed records to pending and retries sync", async () => {
      const failed = [makePendingRecord({ recordId: "a", syncState: "failed" })];
      const pending = [makePendingRecord({ recordId: "a" })];

      mockGetGuestProgressBySyncState
        .mockResolvedValueOnce(failed) // for failed check
        .mockResolvedValueOnce(pending); // for syncAllPending

      mockUpdateSyncStates.mockResolvedValue(undefined);
      mockPost.mockResolvedValue({
        batchId: "batch-1",
        importedRecords: 1,
        skippedRecords: 0,
        characters: [],
        lessons: [],
      });

      const results = await retryFailedSync();

      expect(mockUpdateSyncStates).toHaveBeenCalledWith(["a"], "pending");
      expect(results).toHaveLength(1);
      expect(results[0].success).toBe(true);
    });
  });

  describe("getSyncStatus", () => {
    it("returns counts by sync state", async () => {
      mockGetGuestProgressBySyncState
        .mockResolvedValueOnce([makePendingRecord()]) // pending
        .mockResolvedValueOnce([]) // syncing
        .mockResolvedValueOnce([makePendingRecord(), makePendingRecord()]) // synced
        .mockResolvedValueOnce([]); // failed

      const status = await getSyncStatus();

      expect(status.pending).toBe(1);
      expect(status.syncing).toBe(0);
      expect(status.synced).toBe(2);
      expect(status.failed).toBe(0);
      expect(status.isOnline).toBe(true);
    });
  });
});
