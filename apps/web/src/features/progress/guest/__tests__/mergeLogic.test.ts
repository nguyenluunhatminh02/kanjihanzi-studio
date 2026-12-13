/**
 * Unit tests for merge payload construction and deduplication logic
 * (PRD section 23.3).
 */

import { describe, it, expect } from "vitest";
import {
  groupByCharacter,
  mergeRecordsForCharacter,
  deduplicateByRecordId,
  constructSyncPayload,
  splitIntoBatches,
  validateRecordForSync,
  validateBatchForSync,
} from "../mergeLogic";
import type { GuestProgressRecordWithSync } from "../types";

function makeRecord(
  overrides: Partial<GuestProgressRecordWithSync> = {}
): GuestProgressRecordWithSync {
  return {
    recordId: overrides.recordId ?? "rec-1",
    schemaVersion: 1,
    characterId: overrides.characterId ?? "char-1",
    practiceCount: overrides.practiceCount ?? 1,
    successfulCount: overrides.successfulCount ?? 1,
    bestScore: overrides.bestScore ?? 80,
    lastPracticedAt: overrides.lastPracticedAt ?? "2026-01-01T00:00:00.000Z",
    lessonCompleted: overrides.lessonCompleted ?? false,
    lessonId: overrides.lessonId,
    syncState: overrides.syncState ?? "pending",
    createdAt: overrides.createdAt ?? "2026-01-01T00:00:00.000Z",
    updatedAt: overrides.updatedAt ?? "2026-01-01T00:00:00.000Z",
  };
}

describe("groupByCharacter", () => {
  it("groups records by characterId", () => {
    const records = [
      makeRecord({ recordId: "a", characterId: "c1" }),
      makeRecord({ recordId: "b", characterId: "c2" }),
      makeRecord({ recordId: "c", characterId: "c1" }),
    ];

    const grouped = groupByCharacter(records);

    expect(grouped.size).toBe(2);
    expect(grouped.get("c1")).toHaveLength(2);
    expect(grouped.get("c2")).toHaveLength(1);
  });

  it("returns empty map for empty array", () => {
    const grouped = groupByCharacter([]);
    expect(grouped.size).toBe(0);
  });
});

describe("mergeRecordsForCharacter", () => {
  it("throws on empty array", () => {
    expect(() => mergeRecordsForCharacter([])).toThrow(
      "Cannot merge empty records array"
    );
  });

  it("returns single record unchanged when array has one item", () => {
    const record = makeRecord({ recordId: "only", characterId: "c1" });
    const merged = mergeRecordsForCharacter([record]);

    expect(merged.recordId).toBe("only");
    expect(merged.practiceCount).toBe(1);
    expect(merged.successfulCount).toBe(1);
    expect(merged.bestScore).toBe(80);
    expect(merged.lastPracticedAt).toBe("2026-01-01T00:00:00.000Z");
    expect(merged.lessonCompleted).toBe(false);
  });

  it("sums practiceCount and successfulCount across unique records", () => {
    const records = [
      makeRecord({ recordId: "a", practiceCount: 3, successfulCount: 2 }),
      makeRecord({ recordId: "b", practiceCount: 5, successfulCount: 4 }),
    ];

    const merged = mergeRecordsForCharacter(records);

    expect(merged.practiceCount).toBe(8);
    expect(merged.successfulCount).toBe(6);
  });

  it("deduplicates by recordId before summing", () => {
    const records = [
      makeRecord({ recordId: "dup", practiceCount: 3, successfulCount: 2 }),
      makeRecord({ recordId: "dup", practiceCount: 3, successfulCount: 2 }),
    ];

    const merged = mergeRecordsForCharacter(records);

    // Should only count once after deduplication
    expect(merged.practiceCount).toBe(3);
    expect(merged.successfulCount).toBe(2);
  });

  it("takes max of bestScore", () => {
    const records = [
      makeRecord({ recordId: "a", bestScore: 70 }),
      makeRecord({ recordId: "b", bestScore: 95 }),
      makeRecord({ recordId: "c", bestScore: 85 }),
    ];

    const merged = mergeRecordsForCharacter(records);

    expect(merged.bestScore).toBe(95);
  });

  it("takes latest lastPracticedAt", () => {
    const records = [
      makeRecord({ recordId: "a", lastPracticedAt: "2026-01-01T00:00:00.000Z" }),
      makeRecord({ recordId: "b", lastPracticedAt: "2026-03-01T00:00:00.000Z" }),
      makeRecord({ recordId: "c", lastPracticedAt: "2026-02-01T00:00:00.000Z" }),
    ];

    const merged = mergeRecordsForCharacter(records);

    expect(merged.lastPracticedAt).toBe("2026-03-01T00:00:00.000Z");
  });

  it("sets lessonCompleted to true if any record says completed", () => {
    const records = [
      makeRecord({ recordId: "a", lessonCompleted: false }),
      makeRecord({ recordId: "b", lessonCompleted: true }),
    ];

    const merged = mergeRecordsForCharacter(records);

    expect(merged.lessonCompleted).toBe(true);
  });

  it("keeps lessonId from any record that has one", () => {
    const records = [
      makeRecord({ recordId: "a", lessonId: undefined }),
      makeRecord({ recordId: "b", lessonId: "lesson-1" }),
    ];

    const merged = mergeRecordsForCharacter(records);

    expect(merged.lessonId).toBe("lesson-1");
  });
});

describe("deduplicateByRecordId", () => {
  it("removes duplicate recordIds", () => {
    const records = [
      makeRecord({ recordId: "a", updatedAt: "2026-01-01T00:00:00.000Z" }),
      makeRecord({ recordId: "b", updatedAt: "2026-01-02T00:00:00.000Z" }),
      makeRecord({ recordId: "a", updatedAt: "2026-01-03T00:00:00.000Z" }),
    ];

    const deduped = deduplicateByRecordId(records);

    expect(deduped).toHaveLength(2);
    const aRecord = deduped.find((r) => r.recordId === "a");
    expect(aRecord?.updatedAt).toBe("2026-01-03T00:00:00.000Z");
  });

  it("keeps first record when no updatedAt present", () => {
    const records = [
      makeRecord({ recordId: "a", updatedAt: undefined as unknown as string }),
      makeRecord({ recordId: "a", updatedAt: undefined as unknown as string }),
    ];

    const deduped = deduplicateByRecordId(records);

    expect(deduped).toHaveLength(1);
  });

  it("returns empty array for empty input", () => {
    expect(deduplicateByRecordId([])).toEqual([]);
  });
});

describe("constructSyncPayload", () => {
  it("constructs payload with batchId and merged records", () => {
    const records = [
      makeRecord({ recordId: "a", characterId: "c1", practiceCount: 2 }),
      makeRecord({ recordId: "b", characterId: "c2", practiceCount: 3 }),
    ];

    const payload = constructSyncPayload(records, "batch-1");

    expect(payload.batchId).toBe("batch-1");
    expect(payload.records).toHaveLength(2);
  });

  it("merges records for the same character", () => {
    const records = [
      makeRecord({ recordId: "a", characterId: "c1", practiceCount: 2 }),
      makeRecord({ recordId: "b", characterId: "c1", practiceCount: 3 }),
    ];

    const payload = constructSyncPayload(records, "batch-1");

    expect(payload.records).toHaveLength(1);
    expect(payload.records[0].practiceCount).toBe(5);
    expect(payload.records[0].characterId).toBe("c1");
  });

  it("deduplicates same recordId across payload", () => {
    const records = [
      makeRecord({ recordId: "a", characterId: "c1", practiceCount: 2 }),
      makeRecord({ recordId: "a", characterId: "c1", practiceCount: 2 }),
    ];

    const payload = constructSyncPayload(records, "batch-1");

    expect(payload.records).toHaveLength(1);
    expect(payload.records[0].practiceCount).toBe(2);
  });

  it("returns empty records array for empty input", () => {
    const payload = constructSyncPayload([], "batch-1");

    expect(payload.batchId).toBe("batch-1");
    expect(payload.records).toEqual([]);
  });
});

describe("splitIntoBatches", () => {
  it("splits into batches of specified size", () => {
    const items = [1, 2, 3, 4, 5];
    const batches = splitIntoBatches(items, 2);

    expect(batches).toHaveLength(3);
    expect(batches[0]).toEqual([1, 2]);
    expect(batches[1]).toEqual([3, 4]);
    expect(batches[2]).toEqual([5]);
  });

  it("returns single batch when array fits", () => {
    const items = [1, 2, 3];
    const batches = splitIntoBatches(items, 5);

    expect(batches).toHaveLength(1);
    expect(batches[0]).toEqual([1, 2, 3]);
  });

  it("returns empty array for empty input", () => {
    const batches = splitIntoBatches([], 10);
    expect(batches).toEqual([]);
  });

  it("handles batch size larger than array", () => {
    const items = [1, 2];
    const batches = splitIntoBatches(items, 50);

    expect(batches).toHaveLength(1);
    expect(batches[0]).toEqual([1, 2]);
  });
});

describe("validateRecordForSync", () => {
  it("passes for valid record", () => {
    const record = makeRecord();
    const result = validateRecordForSync(record);

    expect(result.valid).toBe(true);
    expect(result.errors).toEqual([]);
  });

  it("fails when recordId is empty", () => {
    const record = makeRecord({ recordId: "" });
    const result = validateRecordForSync(record);

    expect(result.valid).toBe(false);
    expect(result.errors).toContain("recordId is required");
  });

  it("fails when characterId is empty", () => {
    const record = makeRecord({ characterId: "" });
    const result = validateRecordForSync(record);

    expect(result.valid).toBe(false);
    expect(result.errors).toContain("characterId is required");
  });

  it("fails when practiceCount is negative", () => {
    const record = makeRecord({ practiceCount: -1, successfulCount: 0 });
    const result = validateRecordForSync(record);

    expect(result.valid).toBe(false);
    expect(result.errors).toContain("practiceCount must be non-negative");
  });

  it("fails when successfulCount exceeds practiceCount", () => {
    const record = makeRecord({ practiceCount: 2, successfulCount: 5 });
    const result = validateRecordForSync(record);

    expect(result.valid).toBe(false);
    expect(result.errors).toContain(
      "successfulCount must not exceed practiceCount"
    );
  });

  it("fails when bestScore is out of range", () => {
    const record = makeRecord({ bestScore: 150 });
    const result = validateRecordForSync(record);

    expect(result.valid).toBe(false);
    expect(result.errors).toContain("bestScore must be between 0 and 100");
  });

  it("fails when lastPracticedAt is empty", () => {
    const record = makeRecord({ lastPracticedAt: "" });
    const result = validateRecordForSync(record);

    expect(result.valid).toBe(false);
    expect(result.errors).toContain("lastPracticedAt is required");
  });
});

describe("validateBatchForSync", () => {
  it("passes for valid batch", () => {
    const records = [
      makeRecord({ recordId: "a" }),
      makeRecord({ recordId: "b" }),
    ];

    const result = validateBatchForSync(records);

    expect(result.valid).toBe(true);
    expect(result.errors.size).toBe(0);
  });

  it("fails when duplicate recordIds present", () => {
    const records = [
      makeRecord({ recordId: "a" }),
      makeRecord({ recordId: "a" }),
    ];

    const result = validateBatchForSync(records);

    expect(result.valid).toBe(false);
    expect(result.errors.get("a")).toContain("Duplicate recordId in batch");
  });

  it("reports errors for each invalid record", () => {
    const records = [
      makeRecord({ recordId: "valid" }),
      makeRecord({ recordId: "invalid", characterId: "" }),
    ];

    const result = validateBatchForSync(records);

    expect(result.valid).toBe(false);
    expect(result.errors.has("valid")).toBe(false);
    expect(result.errors.has("invalid")).toBe(true);
    expect(result.errors.get("invalid")).toContain("characterId is required");
  });
});
