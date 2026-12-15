/**
 * Zustand store for sentence practice session state.
 * Manages UI state that doesn't need to persist across page reloads.
 */

import { create } from 'zustand';
import type {
  SentencePracticeLanguage,
  SentencePracticeScriptVariant,
  SentenceAnalysisCharacter,
} from '../types';

/** Filter state for character display. */
export interface CharacterFilters {
  hideUnsupported: boolean;
  hideCompleted: boolean;
}

/** Selection mode for practice flow. */
export type SelectionMode = 'sequential' | 'free';

/** Sentence practice UI state. */
export interface SentencePracticeState {
  // Input state
  inputText: string;
  language: SentencePracticeLanguage;
  scriptVariant: SentencePracticeScriptVariant;

  // Analysis state
  sessionId: string | null;
  characters: SentenceAnalysisCharacter[];
  originalText: string;
  /**
   * True after the learner explicitly left a session ("New Sentence").
   * Blocks the URL→store restore effect from re-hydrating the abandoned
   * session while `?session=` is still in the address bar.
   */
  abandoned: boolean;

  // UI state
  filters: CharacterFilters;
  selectionMode: SelectionMode;

  // Actions
  setInputText: (text: string) => void;
  setLanguage: (language: SentencePracticeLanguage) => void;
  setScriptVariant: (variant: SentencePracticeScriptVariant) => void;
  setSession: (
    sessionId: string,
    characters: SentenceAnalysisCharacter[],
    originalText: string,
  ) => void;
  setFilters: (filters: Partial<CharacterFilters>) => void;
  setSelectionMode: (mode: SelectionMode) => void;
  reset: () => void;
}

const initialState = {
  inputText: '',
  language: 'ja' as SentencePracticeLanguage,
  scriptVariant: 'JAPANESE_KANJI' as SentencePracticeScriptVariant,
  sessionId: null,
  characters: [],
  originalText: '',
  abandoned: false,
  filters: {
    hideUnsupported: false,
    hideCompleted: false,
  },
  selectionMode: 'free' as SelectionMode,
};

export const useSentencePracticeStore = create<SentencePracticeState>((set) => ({
  ...initialState,

  setInputText: (text) => set({ inputText: text }),

  setLanguage: (language) => {
    // Auto-adjust script variant when language changes
    const scriptVariant = language === 'ja' ? 'JAPANESE_KANJI' : 'CHINESE_SIMPLIFIED';
    set({ language, scriptVariant });
  },

  setScriptVariant: (scriptVariant) => set({ scriptVariant }),

  setSession: (sessionId, characters, originalText) =>
    set({ sessionId, characters, originalText, abandoned: false }),

  setFilters: (filters) =>
    set((state) => ({
      filters: { ...state.filters, ...filters },
    })),

  setSelectionMode: (selectionMode) => set({ selectionMode }),

  reset: () => set({ ...initialState, abandoned: true }),
}));
