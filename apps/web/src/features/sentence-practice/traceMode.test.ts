/**
 * Unit tests for the guided-trace state machine (F-03).
 *
 * Run with: npx vitest run src/features/sentence-practice/traceMode.test.ts
 */

import { describe, expect, it } from 'vitest';
import type { CharacterStrokeData, ReferenceStroke, UserStroke } from '@kanjihanzi/shared';
import {
  TRACE_FAIL_FEEDBACK,
  canSubmitTrace,
  evaluateTraceStroke,
  initialTraceState,
  onTraceClear,
  onTracePenUp,
  onTraceUndo,
  strokesForTraceSubmit,
} from './traceMode';

/** Horizontal reference stroke (left → right). */
const HORIZONTAL: ReferenceStroke = {
  index: 0,
  centerline: [
    { x: 0.1, y: 0.5 },
    { x: 0.5, y: 0.5 },
    { x: 0.9, y: 0.5 },
  ],
  startAnchor: { x: 0.1, y: 0.5 },
  endAnchor: { x: 0.9, y: 0.5 },
  directionVerified: true,
  qualityStatus: 'VERIFIED',
};

/** Vertical reference stroke (top → bottom). */
const VERTICAL: ReferenceStroke = {
  index: 1,
  centerline: [
    { x: 0.5, y: 0.1 },
    { x: 0.5, y: 0.5 },
    { x: 0.5, y: 0.9 },
  ],
  startAnchor: { x: 0.5, y: 0.1 },
  endAnchor: { x: 0.5, y: 0.9 },
  directionVerified: true,
  qualityStatus: 'VERIFIED',
};

function createStrokeData(): CharacterStrokeData {
  return {
    characterId: 'test-char',
    scriptVariant: 'JAPANESE_KANJI',
    writingStandard: 'JIS',
    datasetVersion: 'v1',
    coordinateSystem: { width: 1024, height: 1024 },
    strokeCount: 2,
    strokes: [HORIZONTAL, VERTICAL],
  };
}

function createUserStroke(
  id: string,
  points: Array<{ x: number; y: number }>,
): UserStroke {
  const samples = points.map((p, i) => ({ ...p, timestamp: i * 16 }));
  return {
    id,
    points: samples,
    startedAt: 0,
    endedAt: (points.length - 1) * 16,
  };
}

/** User stroke that closely follows the horizontal reference. */
function goodHorizontal(id: string): UserStroke {
  return createUserStroke(id, [
    { x: 0.1, y: 0.5 },
    { x: 0.3, y: 0.5 },
    { x: 0.5, y: 0.5 },
    { x: 0.7, y: 0.5 },
    { x: 0.9, y: 0.5 },
  ]);
}

/** User stroke that closely follows the vertical reference. */
function goodVertical(id: string): UserStroke {
  return createUserStroke(id, [
    { x: 0.5, y: 0.1 },
    { x: 0.5, y: 0.3 },
    { x: 0.5, y: 0.5 },
    { x: 0.5, y: 0.7 },
    { x: 0.5, y: 0.9 },
  ]);
}

/** Clearly wrong stroke (diagonal in the wrong place). */
function badStroke(id: string): UserStroke {
  return createUserStroke(id, [
    { x: 0.05, y: 0.05 },
    { x: 0.15, y: 0.1 },
    { x: 0.25, y: 0.15 },
  ]);
}

describe('evaluateTraceStroke', () => {
  it('passes a stroke that follows the reference trajectory', () => {
    expect(evaluateTraceStroke(goodHorizontal('s1'), HORIZONTAL, createStrokeData())).toBe(true);
  });

  it('fails a stroke that does not match the reference', () => {
    expect(evaluateTraceStroke(badStroke('s1'), HORIZONTAL, createStrokeData())).toBe(false);
  });
});

describe('onTracePenUp — fail does not advance', () => {
  it('keeps expectedStrokeIndex and surfaces retry feedback on failure', () => {
    const strokeData = createStrokeData();
    const before = initialTraceState();
    const { state, passed, failed } = onTracePenUp(before, badStroke('s1'), strokeData);

    expect(passed).toBe(false);
    expect(failed).toBe(true);
    expect(state.expectedStrokeIndex).toBe(0);
    expect(state.feedback).toBe(TRACE_FAIL_FEEDBACK);
    expect(state.passedStrokeIds.has('s1')).toBe(false);
  });

  it('advances expectedStrokeIndex on pass and clears feedback', () => {
    const strokeData = createStrokeData();
    const failedFirst = onTracePenUp(initialTraceState(), badStroke('s1'), strokeData).state;
    const { state, passed } = onTracePenUp(failedFirst, goodHorizontal('s2'), strokeData);

    expect(passed).toBe(true);
    expect(state.expectedStrokeIndex).toBe(1);
    expect(state.feedback).toBeNull();
    expect(state.passedStrokeIds.has('s2')).toBe(true);
  });

  it('advances through every reference stroke and reports completion', () => {
    const strokeData = createStrokeData();
    let state = initialTraceState();

    const first = onTracePenUp(state, goodHorizontal('a'), strokeData);
    state = first.state;
    expect(state.expectedStrokeIndex).toBe(1);
    expect(canSubmitTrace(state, strokeData)).toBe(false);

    const second = onTracePenUp(state, goodVertical('b'), strokeData);
    state = second.state;
    expect(state.expectedStrokeIndex).toBe(2);
    expect(canSubmitTrace(state, strokeData)).toBe(true);
  });

  it('ignores pen-up when strokeData is missing', () => {
    const before = initialTraceState();
    const { state, passed, failed } = onTracePenUp(before, goodHorizontal('s1'), null);
    expect(passed).toBe(false);
    expect(failed).toBe(false);
    expect(state).toBe(before);
  });

  it('ignores extra strokes after all references have passed', () => {
    const strokeData = createStrokeData();
    let state = initialTraceState();
    state = onTracePenUp(state, goodHorizontal('a'), strokeData).state;
    state = onTracePenUp(state, goodVertical('b'), strokeData).state;
    const before = state;

    const { state: after, passed } = onTracePenUp(state, badStroke('c'), strokeData);
    expect(passed).toBe(false);
    expect(after.expectedStrokeIndex).toBe(before.expectedStrokeIndex);
    expect(after).toEqual(before);
  });
});

describe('onTraceUndo', () => {
  it('does not decrement expectedStrokeIndex when removing a failed stroke', () => {
    const strokeData = createStrokeData();
    let state = initialTraceState();
    state = onTracePenUp(state, badStroke('fail'), strokeData).state;
    state = onTracePenUp(state, goodHorizontal('pass'), strokeData).state;
    expect(state.expectedStrokeIndex).toBe(1);

    // Undo the failed attempt (not in passedStrokeIds).
    state = onTraceUndo(state, 'fail');
    expect(state.expectedStrokeIndex).toBe(1);
    expect(state.passedStrokeIds.has('pass')).toBe(true);
  });

  it('decrements expectedStrokeIndex when undoing the latest passed stroke', () => {
    const strokeData = createStrokeData();
    let state = initialTraceState();
    state = onTracePenUp(state, goodHorizontal('a'), strokeData).state;
    state = onTracePenUp(state, goodVertical('b'), strokeData).state;
    expect(state.expectedStrokeIndex).toBe(2);

    state = onTraceUndo(state, 'b');
    expect(state.expectedStrokeIndex).toBe(1);
    expect(state.passedStrokeIds.has('b')).toBe(false);
    expect(state.passedStrokeIds.has('a')).toBe(true);
    expect(canSubmitTrace(state, strokeData)).toBe(false);
  });
});

describe('onTraceClear', () => {
  it('resets index, passed set and feedback', () => {
    const strokeData = createStrokeData();
    let state = initialTraceState();
    state = onTracePenUp(state, badStroke('x'), strokeData).state;
    state = onTracePenUp(state, goodHorizontal('y'), strokeData).state;
    state = onTraceClear();

    expect(state.expectedStrokeIndex).toBe(0);
    expect(state.passedStrokeIds.size).toBe(0);
    expect(state.feedback).toBeNull();
    expect(canSubmitTrace(state, strokeData)).toBe(false);
  });
});

describe('strokesForTraceSubmit', () => {
  it('returns only passed strokes in drawing order', () => {
    const strokeData = createStrokeData();
    const fail = badStroke('fail');
    const pass0 = goodHorizontal('pass0');
    const pass1 = goodVertical('pass1');

    let state = initialTraceState();
    state = onTracePenUp(state, fail, strokeData).state;
    state = onTracePenUp(state, pass0, strokeData).state;
    state = onTracePenUp(state, pass1, strokeData).state;

    const submitted = strokesForTraceSubmit([fail, pass0, pass1], state);
    expect(submitted.map((s) => s.id)).toEqual(['pass0', 'pass1']);
  });
});
