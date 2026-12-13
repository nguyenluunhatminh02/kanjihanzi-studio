/**
 * Offline detection utilities for guest progress sync (PRD section 23.4).
 */

/**
 * Check if the browser is currently online.
 * Uses navigator.onLine when available, falls back to true.
 */
export function isOnline(): boolean {
  if (typeof navigator === "undefined") {
    return true;
  }
  return navigator.onLine;
}

/**
 * Check if the browser is currently offline.
 */
export function isOffline(): boolean {
  return !isOnline();
}

/**
 * Wait until the browser comes back online.
 * Returns a promise that resolves when the browser is online.
 * If already online, resolves immediately.
 */
export function waitForOnline(timeoutMs?: number): Promise<void> {
  if (isOnline()) {
    return Promise.resolve();
  }

  return new Promise((resolve) => {
    const handleOnline = () => {
      window.removeEventListener("online", handleOnline);
      if (timer !== undefined) {
        clearTimeout(timer);
      }
      resolve();
    };

    window.addEventListener("online", handleOnline);

    let timer: ReturnType<typeof setTimeout> | undefined;
    if (timeoutMs !== undefined) {
      timer = setTimeout(() => {
        window.removeEventListener("online", handleOnline);
        resolve();
      }, timeoutMs);
    }
  });
}

/**
 * Subscribe to online/offline events.
 * Returns an unsubscribe function.
 */
export function onConnectivityChange(
  callback: (online: boolean) => void
): () => void {
  const handleOnline = () => callback(true);
  const handleOffline = () => callback(false);

  window.addEventListener("online", handleOnline);
  window.addEventListener("offline", handleOffline);

  return () => {
    window.removeEventListener("online", handleOnline);
    window.removeEventListener("offline", handleOffline);
  };
}
