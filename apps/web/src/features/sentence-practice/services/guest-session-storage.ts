/**
 * IndexedDB wrapper for guest sentence practice session storage.
 *
 * Provides typed access to sentence practice sessions with 7-day expiration.
 * Sessions expire automatically and are cleaned up on load.
 */

import type {
  SentenceCharacterPracticeStatus,
  SentencePracticeLanguage,
  SentencePracticeScriptVariant,
} from '@kanjihanzi/shared';

const DB_NAME = 'kanjihanzi-sentence-practice-sessions';
const DB_VERSION = 1;
const STORE_NAME = 'sessions';

/** 7 days in milliseconds. */
const SESSION_EXPIRY_MS = 7 * 24 * 60 * 60 * 1000;

/** Per-character practice status within a guest session. */
export interface GuestSentencePositionStatus {
  position: number;
  status: SentenceCharacterPracticeStatus;
}

/** A guest sentence practice session record. */
export interface GuestSentenceSession {
  sessionId: string;
  originalText: string;
  normalizedText: string;
  language: SentencePracticeLanguage;
  scriptVariant: SentencePracticeScriptVariant;
  positions: GuestSentencePositionStatus[];
  lastPosition: number;
  updatedAt: string;
  createdAt: string;
}

/**
 * Check if a timestamp is expired (older than 7 days).
 * Pure function for testability.
 */
export function isSessionExpired(updatedAt: string, now: number = Date.now()): boolean {
  const updatedTime = new Date(updatedAt).getTime();
  if (Number.isNaN(updatedTime)) {
    return true; // Invalid timestamp = expired
  }
  return now - updatedTime >= SESSION_EXPIRY_MS;
}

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
        const store = db.createObjectStore(STORE_NAME, { keyPath: 'sessionId' });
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
 * Save or update a guest sentence practice session.
 * Automatically sets updatedAt to current time.
 */
export async function saveGuestSentenceSession(
  session: Omit<GuestSentenceSession, 'updatedAt' | 'createdAt'> & {
    createdAt?: string;
  },
): Promise<GuestSentenceSession> {
  const now = new Date().toISOString();

  const fullSession: GuestSentenceSession = {
    ...session,
    updatedAt: now,
    createdAt: session.createdAt ?? now,
  };

  await withStore('readwrite', (store) => store.put(fullSession));

  return fullSession;
}

/**
 * Get a guest sentence practice session by sessionId.
 * Returns undefined if not found or expired.
 * Automatically removes expired sessions.
 */
export async function getGuestSentenceSession(
  sessionId: string,
): Promise<GuestSentenceSession | undefined> {
  const session = await withStore<GuestSentenceSession | undefined>('readonly', (store) =>
    store.get(sessionId),
  );

  if (!session) {
    return undefined;
  }

  // Check expiration and clean up if expired
  if (isSessionExpired(session.updatedAt)) {
    await clearGuestSentenceSession(sessionId);
    return undefined;
  }

  return session;
}

/**
 * Get all non-expired guest sentence practice sessions.
 * Automatically removes expired sessions.
 */
export async function getAllGuestSentenceSessions(): Promise<GuestSentenceSession[]> {
  const all = await withStore<GuestSentenceSession[]>('readonly', (store) => store.getAll());

  const now = Date.now();
  const valid: GuestSentenceSession[] = [];
  const expiredIds: string[] = [];

  for (const session of all) {
    if (isSessionExpired(session.updatedAt, now)) {
      expiredIds.push(session.sessionId);
    } else {
      valid.push(session);
    }
  }

  // Clean up expired sessions in background
  if (expiredIds.length > 0) {
    clearGuestSentenceSessions(expiredIds).catch(() => {
      // Ignore cleanup errors
    });
  }

  return valid;
}

/**
 * Delete a specific guest sentence practice session.
 */
export async function clearGuestSentenceSession(sessionId: string): Promise<void> {
  await withStore('readwrite', (store) => store.delete(sessionId));
}

/**
 * Delete multiple guest sentence practice sessions.
 */
export async function clearGuestSentenceSessions(sessionIds: string[]): Promise<void> {
  if (sessionIds.length === 0) return;

  await withStore('readwrite', async (store) => {
    for (const sessionId of sessionIds) {
      store.delete(sessionId);
    }
  });
}

/**
 * Delete all guest sentence practice sessions.
 */
export async function clearAllGuestSentenceSessions(): Promise<void> {
  await withStore('readwrite', (store) => store.clear());
}

/**
 * Update the positions status for a session.
 */
export async function updateSessionPositions(
  sessionId: string,
  positions: GuestSentencePositionStatus[],
  lastPosition: number,
): Promise<GuestSentenceSession | undefined> {
  const session = await getGuestSentenceSession(sessionId);
  if (!session) {
    return undefined;
  }

  const updated: GuestSentenceSession = {
    ...session,
    positions,
    lastPosition,
    updatedAt: new Date().toISOString(),
  };

  await withStore('readwrite', (store) => store.put(updated));

  return updated;
}

/**
 * Check if a session exists and is not expired.
 */
export async function hasGuestSentenceSession(sessionId: string): Promise<boolean> {
  const session = await getGuestSentenceSession(sessionId);
  return session !== undefined;
}
