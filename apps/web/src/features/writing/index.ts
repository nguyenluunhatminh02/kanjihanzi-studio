/**
 * Writing practice feature module (PRD sections 10.5-10.6, 11.4, 15.3).
 *
 * Exports the workspace UI, session state machine, data hooks and
 * analytics helpers used by app/(learning)/practice/[characterId].
 */

export { PracticeWorkspace } from './PracticeWorkspace';
export type { PracticeWorkspaceProps } from './PracticeWorkspace';

export { PracticeControls } from './PracticeControls';
export type { PracticeControlsProps } from './PracticeControls';

export { PracticeResultView } from './PracticeResultView';
export type { PracticeResultViewProps } from './PracticeResultView';

export { usePracticeSession, buildAttemptPayload } from './usePracticeSession';
export type {
  BuildAttemptPayloadInput,
  PracticeSessionState,
  SaveStatus,
  UsePracticeSessionResult,
  WorkspaceMode,
  WorkspacePhase,
} from './usePracticeSession';

export { usePracticeShortcuts } from './usePracticeShortcuts';
export type { PracticeShortcutHandlers } from './usePracticeShortcuts';

export {
  generateIdempotencyKey,
  parseAttemptRequest,
  resolveStrokeAssetUrl,
  submitPracticeAttempt,
  usePracticeCharacter,
  usePracticeLesson,
  usePracticeStrokeData,
} from './api';

export {
  GUEST_ATTEMPT_SCHEMA_VERSION,
  getGuestAttemptTotals,
  saveGuestAttempt,
} from './guestAttempts';
export type { SaveGuestAttemptInput, SaveGuestAttemptResult } from './guestAttempts';

export {
  WRITING_ANALYTICS_EVENT,
  trackAttemptFailed,
  trackAttemptPassed,
  trackAttemptSubmitted,
  trackCharacterOpened,
  trackFreehandStarted,
  trackHintRequested,
  trackStrokeAnimationPlayed,
  trackTraceStarted,
  trackWritingEvent,
} from './analytics';
export type {
  WritingAnalyticsDetail,
  WritingAnalyticsEvent,
  WritingAnalyticsProperties,
} from './analytics';
