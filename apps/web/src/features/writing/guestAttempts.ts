/**
 * Guest attempt persistence for the writing practice workspace (PRD 23.1).
 *
 * Signed-in learners POST /practice/attempts; guests write a versioned
 * GuestProgressRecord into the shared IndexedDB guest store so their
 * practice counts, best scores and last-practiced timestamps survive a
 * reload and can be merged on sign-in (PRD 23.2-23.3).
 */

import type { PracticeResult } from '@kanjihanzi/shared';
import {
  generateRecordId,
  getGuestProgressByCharacter,
  saveGuestProgress,
} from '@/features/progress/guest/indexeddb';

/** Schema version for guest practice records written by this module. */
export const GUEST_ATTEMPT_SCHEMA_VERSION = 1;

export interface SaveGuestAttemptInput {
  characterId: string;
  lessonId?: string;
  overallScore: number;
  result: PracticeResult;
  /** ISO-8601 UTC; defaults to now. */
  lastPracticedAt?: string;
}

export interface SaveGuestAttemptResult {
  recordId: string;
  practiceCount: number;
  successfulCount: number;
  bestScore: number;
}

function isPassed(result: PracticeResult): boolean {
  return result === 'PASSED';
}

/**
 * Persist one completed attempt into the guest IndexedDB store.
 *
 * Each submit writes its own record (stable client recordId) so the sync
 * merge can deduplicate by recordId and sum practiceCount safely
 * (PRD section 23.3).
 */
export async function saveGuestAttempt(
  input: SaveGuestAttemptInput,
): Promise<SaveGuestAttemptResult> {
  const lastPracticedAt = input.lastPracticedAt ?? new Date().toISOString();
  const successful = isPassed(input.result) ? 1 : 0;

  const record = await saveGuestProgress({
    recordId: generateRecordId(),
    schemaVersion: GUEST_ATTEMPT_SCHEMA_VERSION,
    characterId: input.characterId,
    lessonId: input.lessonId,
    practiceCount: 1,
    successfulCount: successful,
    bestScore: Math.max(0, Math.min(100, Math.round(input.overallScore))),
    lastPracticedAt,
    lessonCompleted: false,
  });

  return {
    recordId: record.recordId,
    practiceCount: record.practiceCount,
    successfulCount: record.successfulCount,
    bestScore: record.bestScore,
  };
}

/**
 * Read local guest aggregates for a character (display helper; the server
 * remains authoritative after sync).
 */
export async function getGuestAttemptTotals(characterId: string): Promise<{
  practiceCount: number;
  successfulCount: number;
  bestScore: number;
}> {
  const records = await getGuestProgressByCharacter(characterId);
  return {
    practiceCount: records.reduce((sum, r) => sum + r.practiceCount, 0),
    successfulCount: records.reduce((sum, r) => sum + r.successfulCount, 0),
    bestScore: records.reduce((max, r) => Math.max(max, r.bestScore), 0),
  };
}
