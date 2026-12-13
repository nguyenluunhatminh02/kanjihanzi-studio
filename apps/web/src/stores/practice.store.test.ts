/**
 * Unit tests for practice state transitions (PRD 28.2 "Practice state
 * transitions" and 16.7 writing-mode session lifecycle).
 */

import { beforeEach, describe, expect, it } from 'vitest';
import { usePracticeStore } from './practice.store';

const POINTS = [
  { x: 0.1, y: 0.1 },
  { x: 0.2, y: 0.2 },
  { x: 0.3, y: 0.3 },
];

function reset() {
  usePracticeStore.getState().endSession();
  usePracticeStore.getState().setRecording(false);
}

describe('practice.store', () => {
  beforeEach(reset);

  it('starts with no session and not recording', () => {
    const state = usePracticeStore.getState();
    expect(state.session).toBeNull();
    expect(state.isRecording).toBe(false);
  });

  it('startSession creates a fresh session in the given mode', () => {
    usePracticeStore.getState().startSession('char-1', 'trace');

    const { session } = usePracticeStore.getState();
    expect(session).not.toBeNull();
    expect(session!.characterId).toBe('char-1');
    expect(session!.mode).toBe('trace');
    expect(session!.currentStrokeIndex).toBe(0);
    expect(session!.userStrokes).toEqual([]);
    expect(session!.isComplete).toBe(false);
    expect(session!.score).toBeUndefined();
  });

  it('startSession resets a previous in-flight session', () => {
    usePracticeStore.getState().startSession('char-1', 'trace');
    usePracticeStore.getState().addStroke(POINTS);
    usePracticeStore.getState().setComplete(80);

    usePracticeStore.getState().startSession('char-2', 'freehand');

    const { session } = usePracticeStore.getState();
    expect(session!.characterId).toBe('char-2');
    expect(session!.userStrokes).toEqual([]);
    expect(session!.currentStrokeIndex).toBe(0);
    expect(session!.isComplete).toBe(false);
    expect(session!.score).toBeUndefined();
  });

  it('addStroke appends a stroke and advances the stroke index', () => {
    usePracticeStore.getState().startSession('char-1', 'trace');
    usePracticeStore.getState().addStroke(POINTS);
    usePracticeStore.getState().addStroke(POINTS);

    const { session } = usePracticeStore.getState();
    expect(session!.userStrokes).toHaveLength(2);
    expect(session!.userStrokes[0]!.index).toBe(0);
    expect(session!.userStrokes[1]!.index).toBe(1);
    expect(session!.currentStrokeIndex).toBe(2);
    expect(session!.userStrokes[0]!.points).toHaveLength(3);
    expect(session!.userStrokes[0]!.timestamp).toBeTypeOf('number');
  });

  it('addStroke is a no-op when no session is active', () => {
    const before = usePracticeStore.getState();
    usePracticeStore.getState().addStroke(POINTS);

    const after = usePracticeStore.getState();
    expect(after.session).toBe(before.session);
    expect(after.session).toBeNull();
  });

  it('clearStrokes empties strokes and rewinds the index', () => {
    usePracticeStore.getState().startSession('char-1', 'trace');
    usePracticeStore.getState().addStroke(POINTS);
    usePracticeStore.getState().addStroke(POINTS);

    usePracticeStore.getState().clearStrokes();

    const { session } = usePracticeStore.getState();
    expect(session!.userStrokes).toEqual([]);
    expect(session!.currentStrokeIndex).toBe(0);
    expect(session!.isComplete).toBe(false);
  });

  it('setRecording toggles the recording flag', () => {
    usePracticeStore.getState().setRecording(true);
    expect(usePracticeStore.getState().isRecording).toBe(true);

    usePracticeStore.getState().setRecording(false);
    expect(usePracticeStore.getState().isRecording).toBe(false);
  });

  it('setComplete marks the session done, stores the score and stops recording', () => {
    usePracticeStore.getState().startSession('char-1', 'freehand');
    usePracticeStore.getState().setRecording(true);

    usePracticeStore.getState().setComplete(85);

    const state = usePracticeStore.getState();
    expect(state.session!.isComplete).toBe(true);
    expect(state.session!.score).toBe(85);
    expect(state.isRecording).toBe(false);
  });

  it('setComplete without a score leaves score undefined', () => {
    usePracticeStore.getState().startSession('char-1', 'freehand');
    usePracticeStore.getState().setComplete();

    expect(usePracticeStore.getState().session!.score).toBeUndefined();
    expect(usePracticeStore.getState().session!.isComplete).toBe(true);
  });

  it('endSession clears the session and recording flag', () => {
    usePracticeStore.getState().startSession('char-1', 'trace');
    usePracticeStore.getState().setRecording(true);
    usePracticeStore.getState().addStroke(POINTS);

    usePracticeStore.getState().endSession();

    const state = usePracticeStore.getState();
    expect(state.session).toBeNull();
    expect(state.isRecording).toBe(false);
  });

  it('supports the trace -> freehand mode switch (PRD 16.7)', () => {
    usePracticeStore.getState().startSession('char-1', 'trace');
    usePracticeStore.getState().addStroke(POINTS);

    usePracticeStore.getState().startSession('char-1', 'freehand');

    const { session } = usePracticeStore.getState();
    expect(session!.mode).toBe('freehand');
    expect(session!.userStrokes).toEqual([]);
  });
});
