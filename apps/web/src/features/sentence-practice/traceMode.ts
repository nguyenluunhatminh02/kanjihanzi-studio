/**
 * Guided-trace state machine for sentence practice (F-03).
 *
 * Pure functions — no React, no DOM. The hook owns the React state and
 * calls these reducers on pen-up / undo / clear.
 *
 * Model:
 * - `expectedStrokeIndex` is the zero-based reference stroke the learner
 *   should draw next. It is independent of `strokes.length` (which counts
 *   every committed attempt, passed or failed).
 * - On pen-up the just-committed stroke is evaluated against the reference
 *   at `expectedStrokeIndex`. PASS advances the index; FAIL keeps it and
 *   surfaces retry feedback.
 * - Submit in trace mode is enabled only when every reference stroke has
 *   passed (`expectedStrokeIndex >= totalStrokes`).
 * - Undo removes the last committed stroke. If that stroke had passed, the
 *   index is decremented (explicit un-pass of the latest stroke only).
 *   Clear resets everything (full un-pass).
 */

import type { CharacterStrokeData, ReferenceStroke, UserStroke } from '@kanjihanzi/shared';
import { evaluateAttempt } from '@/canvas/evaluators';

/** Retry copy shown when a traced stroke fails evaluation. */
export const TRACE_FAIL_FEEDBACK = 'Stroke did not match — try again.';

/** Immutable trace-mode state. */
export interface TraceModeState {
  /** Zero-based index of the reference stroke expected next. */
  expectedStrokeIndex: number;
  /** Ids of committed strokes that passed evaluation (drawing order). */
  passedStrokeIds: ReadonlySet<string>;
  /** Retry feedback for the last failed pen-up (null when none). */
  feedback: string | null;
}

/** Fresh state for a new character / attempt. */
export function initialTraceState(): TraceModeState {
  return {
    expectedStrokeIndex: 0,
    passedStrokeIds: new Set<string>(),
    feedback: null,
  };
}

/**
 * Evaluate a single user stroke against one reference stroke by running the
 * shared attempt pipeline on a synthetic one-stroke dataset.
 *
 * The reference is re-indexed to 0 so the order gate and stroke-count rules
 * treat it as a standalone pair; geometry/scoring are unchanged.
 */
export function evaluateTraceStroke(
  userStroke: UserStroke,
  reference: ReferenceStroke,
  strokeData: CharacterStrokeData,
): boolean {
  const singleReference: ReferenceStroke = { ...reference, index: 0 };
  const singleData: CharacterStrokeData = {
    ...strokeData,
    strokeCount: 1,
    strokes: [singleReference],
  };
  try {
    const evaluation = evaluateAttempt([userStroke], singleData);
    return evaluation.strokes[0]?.passed === true;
  } catch {
    // Fail closed: evaluator errors must not advance the guided index.
    return false;
  }
}

/** Result of a pen-up evaluation in trace mode. */
export interface PenUpResult {
  state: TraceModeState;
  /** True when the stroke passed and the guided index advanced. */
  passed: boolean;
  /** True when the stroke failed and retry feedback should be shown. */
  failed: boolean;
}

/**
 * Apply a completed stroke against the current expected reference.
 * No-ops when there is no expected reference (index past the end).
 */
export function onTracePenUp(
  state: TraceModeState,
  userStroke: UserStroke,
  strokeData: CharacterStrokeData | null,
): PenUpResult {
  if (!strokeData || strokeData.strokes.length === 0) {
    return { state, passed: false, failed: false };
  }

  const references = [...strokeData.strokes].sort((a, b) => a.index - b.index);
  const reference = references[state.expectedStrokeIndex];
  if (!reference) {
    // All reference strokes already passed — ignore extra strokes.
    return { state, passed: false, failed: false };
  }

  const passed = evaluateTraceStroke(userStroke, reference, strokeData);
  if (!passed) {
    return {
      state: { ...state, feedback: TRACE_FAIL_FEEDBACK },
      passed: false,
      failed: true,
    };
  }

  const passedStrokeIds = new Set(state.passedStrokeIds);
  passedStrokeIds.add(userStroke.id);
  return {
    state: {
      expectedStrokeIndex: state.expectedStrokeIndex + 1,
      passedStrokeIds,
      feedback: null,
    },
    passed: true,
    failed: false,
  };
}

/**
 * Undo the last committed stroke. If it had passed, the guided index steps
 * back so the learner can redraw that reference stroke.
 */
export function onTraceUndo(
  state: TraceModeState,
  removedStrokeId: string,
): TraceModeState {
  if (!state.passedStrokeIds.has(removedStrokeId)) {
    // Failed / un-tracked attempt: index and feedback unchanged.
    return state;
  }
  const passedStrokeIds = new Set(state.passedStrokeIds);
  passedStrokeIds.delete(removedStrokeId);
  return {
    expectedStrokeIndex: Math.max(0, state.expectedStrokeIndex - 1),
    passedStrokeIds,
    feedback: null,
  };
}

/** Full reset (clear-all or character change). */
export function onTraceClear(): TraceModeState {
  return initialTraceState();
}

/** True when every reference stroke has passed and submit may run. */
export function canSubmitTrace(state: TraceModeState, strokeData: CharacterStrokeData | null): boolean {
  if (!strokeData || strokeData.strokes.length === 0) return false;
  return state.expectedStrokeIndex >= strokeData.strokes.length;
}

/**
 * Strokes to submit in trace mode: only the passed attempts, in drawing
 * order. Falls back to all strokes when the passed set is empty (should
 * not happen once canSubmitTrace is true, but keeps submit total).
 */
export function strokesForTraceSubmit(
  strokes: readonly UserStroke[],
  state: TraceModeState,
): UserStroke[] {
  const passed = strokes.filter((s) => state.passedStrokeIds.has(s.id));
  return passed.length > 0 ? passed : [...strokes];
}
