import { create } from 'zustand';

export type PracticeMode = 'trace' | 'freehand' | 'quiz';

export interface PracticeSession {
  characterId: string;
  mode: PracticeMode;
  currentStrokeIndex: number;
  userStrokes: Array<{
    index: number;
    points: Array<{ x: number; y: number; pressure?: number }>;
    timestamp: number;
  }>;
  isComplete: boolean;
  score?: number;
}

interface PracticeState {
  session: PracticeSession | null;
  isRecording: boolean;

  // Actions
  startSession: (characterId: string, mode: PracticeMode) => void;
  endSession: () => void;
  addStroke: (points: Array<{ x: number; y: number; pressure?: number }>) => void;
  clearStrokes: () => void;
  setRecording: (isRecording: boolean) => void;
  setComplete: (score?: number) => void;
}

export const usePracticeStore = create<PracticeState>((set) => ({
  session: null,
  isRecording: false,

  startSession: (characterId, mode) =>
    set({
      session: {
        characterId,
        mode,
        currentStrokeIndex: 0,
        userStrokes: [],
        isComplete: false,
      },
      isRecording: false,
    }),

  endSession: () => set({ session: null, isRecording: false }),

  addStroke: (points) =>
    set((state) => {
      if (!state.session) return state;

      const newStroke = {
        index: state.session.currentStrokeIndex,
        points,
        timestamp: Date.now(),
      };

      return {
        session: {
          ...state.session,
          userStrokes: [...state.session.userStrokes, newStroke],
          currentStrokeIndex: state.session.currentStrokeIndex + 1,
        },
      };
    }),

  clearStrokes: () =>
    set((state) => {
      if (!state.session) return state;

      return {
        session: {
          ...state.session,
          userStrokes: [],
          currentStrokeIndex: 0,
        },
      };
    }),

  setRecording: (isRecording) => set({ isRecording }),

  setComplete: (score) =>
    set((state) => {
      if (!state.session) return state;

      return {
        session: {
          ...state.session,
          isComplete: true,
          score,
        },
        isRecording: false,
      };
    }),
}));
