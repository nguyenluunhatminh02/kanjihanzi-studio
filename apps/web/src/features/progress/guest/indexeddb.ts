/**
 * IndexedDB wrapper for guest progress storage (PRD section 23.1).
 *
 * Handwritten wrapper to avoid external dependencies. Provides typed
 * access to guest progress records with stable client UUIDs for
 * deduplication during sync.
 */

import type { GuestProgressRecordWithSync, SyncState } from './types';

const DB_NAME = 'kanjihanzi-guest-progress';
const DB_VERSION = 1;
const STORE_NAME = 'progress-records';
const SCHEMA_VERSION = 1;

/**
 * Open the IndexedDB database.
 */
function openDB(): Promise<IDBDatabase> {
  return new Promise((resolve, reject) => {
    if (typeof indexedDB === 'undefined') {
      reject(new Error('IndexedDB is not available in this environment'));
      return;
    }

    const request = indexedDB.open(DB_NAME, DB_VERSION);

    request.onerror = () => reject(request.error);
    request.onsuccess = () => resolve(request.result);

    request.onupgradeneeded = (event) => {
      const db = (event.target as IDBOpenDBRequest).result;

      if (!db.objectStoreNames.contains(STORE_NAME)) {
        const store = db.createObjectStore(STORE_NAME, { keyPath: 'recordId' });
        store.createIndex('syncState', 'syncState', { unique: false });
        store.createIndex('characterId', 'characterId', { unique: false });
        store.createIndex('updatedAt', 'updatedAt', { unique: false });
      }
    };
  });
}

/**
 * Execute a transaction on the object store.
 */
async function withStore<T>(
  mode: IDBTransactionMode,
  callback: (store: IDBObjectStore) => IDBRequest<T> | Promise<T>,
): Promise<T> {
  const db = await openDB();

  return new Promise((resolve, reject) => {
    const transaction = db.transaction(STORE_NAME, mode);
    const store = transaction.objectStore(STORE_NAME);

    let result: T;

    transaction.oncomplete = () => {
      db.close();
      resolve(result);
    };

    transaction.onerror = () => {
      db.close();
      reject(transaction.error);
    };

    transaction.onabort = () => {
      db.close();
      reject(transaction.error ?? new Error('Transaction aborted'));
    };

    const requestOrPromise = callback(store);

    if (requestOrPromise instanceof Promise) {
      requestOrPromise
        .then((value) => {
          result = value;
        })
        .catch((error) => {
          transaction.abort();
          reject(error);
        });
    } else {
      const request = requestOrPromise as IDBRequest<T>;
      request.onsuccess = () => {
        result = request.result;
      };
      request.onerror = () => reject(request.error);
    }
  });
}

/**
 * Wrap an IDBRequest in a promise.
 *
 * IDBRequest is NOT thenable — `await store.get(...)` resolves to the
 * request object itself (not its result), which is how updateSyncStates
 * used to write garbage records and throw DataError. Always go through
 * this helper (or withStore's built-in request path) instead.
 */
function requestToPromise<T>(request: IDBRequest<T>): Promise<T> {
  return new Promise<T>((resolve, reject) => {
    request.onsuccess = () => resolve(request.result);
    request.onerror = () => reject(request.error ?? new Error('IndexedDB request failed'));
  });
}

/**
 * Generate a stable UUID for a guest progress record.
 */
export function generateRecordId(): string {
  if (typeof crypto !== 'undefined' && crypto.randomUUID) {
    return crypto.randomUUID();
  }
  // Fallback for environments without crypto.randomUUID
  return 'xxxxxxxx-xxxx-4xxx-yxxx-xxxxxxxxxxxx'.replace(/[xy]/g, (c) => {
    const r = (Math.random() * 16) | 0;
    const v = c === 'x' ? r : (r & 0x3) | 0x8;
    return v.toString(16);
  });
}

/**
 * Save or update a guest progress record.
 */
export async function saveGuestProgress(
  record: Omit<
    GuestProgressRecordWithSync,
    'syncState' | 'createdAt' | 'updatedAt' | 'schemaVersion'
  > & {
    recordId?: string;
    schemaVersion?: number;
    createdAt?: string;
  },
): Promise<GuestProgressRecordWithSync> {
  const now = new Date().toISOString();
  const recordId = record.recordId ?? generateRecordId();

  const fullRecord: GuestProgressRecordWithSync = {
    ...record,
    recordId,
    schemaVersion: record.schemaVersion ?? SCHEMA_VERSION,
    syncState: 'pending',
    createdAt: record.createdAt ?? now,
    updatedAt: now,
  };

  await withStore('readwrite', (store) => store.put(fullRecord));

  return fullRecord;
}

/**
 * Get a guest progress record by recordId.
 */
export async function getGuestProgress(
  recordId: string,
): Promise<GuestProgressRecordWithSync | undefined> {
  return withStore('readonly', (store) => store.get(recordId));
}

/**
 * Get all guest progress records.
 */
export async function getAllGuestProgress(): Promise<GuestProgressRecordWithSync[]> {
  return withStore('readonly', (store) => store.getAll());
}

/**
 * Get guest progress records by sync state.
 */
export async function getGuestProgressBySyncState(
  syncState: SyncState,
): Promise<GuestProgressRecordWithSync[]> {
  return withStore('readonly', (store) => {
    const index = store.index('syncState');
    return index.getAll(syncState);
  });
}

/**
 * Get guest progress records for a specific character.
 */
export async function getGuestProgressByCharacter(
  characterId: string,
): Promise<GuestProgressRecordWithSync[]> {
  return withStore('readonly', (store) => {
    const index = store.index('characterId');
    return index.getAll(characterId);
  });
}

/**
 * Update the sync state of a record.
 */
export async function updateSyncState(recordId: string, syncState: SyncState): Promise<void> {
  const record = await getGuestProgress(recordId);
  if (!record) {
    throw new Error(`Record not found: ${recordId}`);
  }

  const updated = {
    ...record,
    syncState,
    updatedAt: new Date().toISOString(),
  };

  await withStore('readwrite', (store) => store.put(updated));
}

/**
 * Update sync states for multiple records.
 */
export async function updateSyncStates(recordIds: string[], syncState: SyncState): Promise<void> {
  if (recordIds.length === 0) return;

  await withStore('readwrite', async (store) => {
    const now = new Date().toISOString();
    for (const recordId of recordIds) {
      // IDBRequest is not thenable — await store.get() would resolve to the
      // request object itself. Wrap it so we get the actual record value.
      const record = await requestToPromise<GuestProgressRecordWithSync | undefined>(
        store.get(recordId),
      );
      if (record) {
        await requestToPromise(
          store.put({
            ...record,
            syncState,
            updatedAt: now,
          }),
        );
      }
    }
  });
}

/**
 * Delete a guest progress record.
 */
export async function deleteGuestProgress(recordId: string): Promise<void> {
  await withStore('readwrite', (store) => store.delete(recordId));
}

/**
 * Delete all guest progress records.
 */
export async function clearAllGuestProgress(): Promise<void> {
  await withStore('readwrite', (store) => store.clear());
}

/**
 * Delete all synced guest progress records.
 */
export async function clearSyncedGuestProgress(): Promise<void> {
  const synced = await getGuestProgressBySyncState('synced');
  if (synced.length === 0) return;

  await withStore('readwrite', async (store) => {
    for (const record of synced) {
      store.delete(record.recordId);
    }
    return Promise.resolve();
  });
}

/**
 * Get count of records by sync state.
 */
export async function getSyncStateCounts(): Promise<Record<SyncState, number>> {
  const all = await getAllGuestProgress();
  const counts: Record<SyncState, number> = {
    pending: 0,
    syncing: 0,
    synced: 0,
    failed: 0,
  };

  for (const record of all) {
    counts[record.syncState]++;
  }

  return counts;
}

/**
 * Check if there are any pending records to sync.
 */
export async function hasPendingSync(): Promise<boolean> {
  const pending = await getGuestProgressBySyncState('pending');
  return pending.length > 0;
}
