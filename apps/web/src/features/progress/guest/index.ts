/**
 * Guest progress feature (PRD section 23).
 *
 * Provides IndexedDB storage, merge logic, sync service, and React hooks
 * for guest learning progress with offline support.
 */

// Types
export * from "./types";

// IndexedDB operations
export * from "./indexeddb";

// Merge and payload construction logic
export * from "./mergeLogic";

// Sync service
export * from "./syncService";

// Offline detection
export * from "./offlineDetection";

// React hooks
export * from "./hooks";

// UI components
export { MergeConfirmationDialog } from "./MergeConfirmationDialog";
export type { MergeConfirmationDialogProps } from "./MergeConfirmationDialog";
