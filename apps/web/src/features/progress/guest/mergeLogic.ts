/**
 * Merge logic for guest progress sync (PRD section 23.3).
 *
 * Pure functions for constructing sync payloads and deduplication.
 */

import type { GuestProgressRecord } from '@kanjihanzi/shared';
import type { GuestProgressRecordWithSync } from './types';

/**
 * Group records by characterId for merge operations.
 */
export function groupByCharacter(
  records: GuestProgressRecordWithSync[],
): Map<string, GuestProgressRecordWithSync[]> {
  const grouped = new Map<string, GuestProgressRecordWithSync[]>();

  for (const record of records) {
    const existing = grouped.get(record.characterId) ?? [];
    existing.push(record);
    grouped.set(record.characterId, existing);
  }

  return grouped;
}

/**
 * Merge multiple records for the same character into a single record.
 * Applies PRD 23.3 merge rules:
 * - practiceCount: sum (with deduplication via recordId)
 * - successfulCount: sum (with deduplication via recordId)
 * - bestScore: maximum
 * - lastPracticedAt: latest timestamp
 * - lessonCompleted: true if any record says completed
 */
export function mergeRecordsForCharacter(
  records: GuestProgressRecordWithSync[],
): GuestProgressRecord {
  if (records.length === 0) {
    throw new Error('Cannot merge empty records array');
  }

  if (records.length === 1) {
    const single = records[0];
    return {
      recordId: single.recordId,
      schemaVersion: single.schemaVersion,
      characterId: single.characterId,
      practiceCount: single.practiceCount,
      successfulCount: single.successfulCount,
      bestScore: single.bestScore,
      lastPracticedAt: single.lastPracticedAt,
      lessonCompleted: single.lessonCompleted,
      lessonId: single.lessonId,
    };
  }

  // Deduplicate by recordId to prevent double-counting
  const uniqueRecords = deduplicateByRecordId(records);

  const practiceCount = uniqueRecords.reduce((sum, r) => sum + r.practiceCount, 0);
  const successfulCount = uniqueRecords.reduce((sum, r) => sum + r.successfulCount, 0);
  const bestScore = Math.max(...uniqueRecords.map((r) => r.bestScore));
  const lastPracticedAt = uniqueRecords
    .map((r) => r.lastPracticedAt)
    .sort()
    .pop()!;
  const lessonCompleted = uniqueRecords.some((r) => r.lessonCompleted);
  const lessonId = uniqueRecords.find((r) => r.lessonId)?.lessonId;

  // Use the first record's ID as the merged record ID
  // The server will use recordId for deduplication
  const primaryRecord = uniqueRecords[0];

  return {
    recordId: primaryRecord.recordId,
    schemaVersion: primaryRecord.schemaVersion,
    characterId: primaryRecord.characterId,
    practiceCount,
    successfulCount,
    bestScore,
    lastPracticedAt,
    lessonCompleted,
    lessonId,
  };
}

/**
 * Deduplicate records by recordId, keeping the most recent version.
 */
export function deduplicateByRecordId<T extends { recordId: string; updatedAt?: string }>(
  records: T[],
): T[] {
  const seen = new Map<string, T>();

  for (const record of records) {
    const existing = seen.get(record.recordId);
    if (!existing) {
      seen.set(record.recordId, record);
    } else if (record.updatedAt && existing.updatedAt) {
      // Keep the more recent record
      if (record.updatedAt > existing.updatedAt) {
        seen.set(record.recordId, record);
      }
    }
  }

  return Array.from(seen.values());
}

/**
 * Construct a sync payload from pending records.
 * Groups by character and applies merge rules.
 */
export function constructSyncPayload(
  pendingRecords: GuestProgressRecordWithSync[],
  batchId: string,
): { batchId: string; records: GuestProgressRecord[] } {
  const grouped = groupByCharacter(pendingRecords);
  const mergedRecords: GuestProgressRecord[] = [];

  for (const [, characterRecords] of grouped) {
    const merged = mergeRecordsForCharacter(characterRecords);
    mergedRecords.push(merged);
  }

  return {
    batchId,
    records: mergedRecords,
  };
}

/**
 * Split records into batches of specified size.
 */
export function splitIntoBatches<T>(records: T[], batchSize: number): T[][] {
  const batches: T[][] = [];
  for (let i = 0; i < records.length; i += batchSize) {
    batches.push(records.slice(i, i + batchSize));
  }
  return batches;
}

/**
 * Validate that a record has required fields for sync.
 */
export function validateRecordForSync(record: GuestProgressRecordWithSync): {
  valid: boolean;
  errors: string[];
} {
  const errors: string[] = [];

  if (!record.recordId || record.recordId.trim() === '') {
    errors.push('recordId is required');
  }

  if (!record.characterId || record.characterId.trim() === '') {
    errors.push('characterId is required');
  }

  if (record.practiceCount < 0) {
    errors.push('practiceCount must be non-negative');
  }

  if (record.successfulCount < 0) {
    errors.push('successfulCount must be non-negative');
  }

  if (record.successfulCount > record.practiceCount) {
    errors.push('successfulCount must not exceed practiceCount');
  }

  if (record.bestScore < 0 || record.bestScore > 100) {
    errors.push('bestScore must be between 0 and 100');
  }

  if (!record.lastPracticedAt || record.lastPracticedAt.trim() === '') {
    errors.push('lastPracticedAt is required');
  }

  return {
    valid: errors.length === 0,
    errors,
  };
}

/**
 * Validate all records in a batch for sync.
 */
export function validateBatchForSync(records: GuestProgressRecordWithSync[]): {
  valid: boolean;
  errors: Map<string, string[]>;
} {
  const errors = new Map<string, string[]>();

  // Check for duplicate recordIds
  const recordIds = new Set<string>();
  for (const record of records) {
    if (recordIds.has(record.recordId)) {
      const existing = errors.get(record.recordId) ?? [];
      existing.push('Duplicate recordId in batch');
      errors.set(record.recordId, existing);
    }
    recordIds.add(record.recordId);
  }

  // Validate each record
  for (const record of records) {
    const validation = validateRecordForSync(record);
    if (!validation.valid) {
      errors.set(record.recordId, validation.errors);
    }
  }

  return {
    valid: errors.size === 0,
    errors,
  };
}
