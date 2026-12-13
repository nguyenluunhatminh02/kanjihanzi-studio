import { create } from 'zustand';
import type { Language, JlptLevel, ChineseLevel } from '@/lib/api/types';

interface LearningState {
  selectedLanguage: Language | null;
  selectedLevel: JlptLevel | ChineseLevel | null;
  currentLessonId: string | null;

  // Actions
  setLanguage: (language: Language) => void;
  setLevel: (level: JlptLevel | ChineseLevel) => void;
  setCurrentLesson: (lessonId: string) => void;
  reset: () => void;
}

export const useLearningStore = create<LearningState>((set) => ({
  selectedLanguage: null,
  selectedLevel: null,
  currentLessonId: null,

  setLanguage: (language) => set({ selectedLanguage: language, selectedLevel: null }),

  setLevel: (level) => set({ selectedLevel: level }),

  setCurrentLesson: (lessonId) => set({ currentLessonId: lessonId }),

  reset: () => set({ selectedLanguage: null, selectedLevel: null, currentLessonId: null }),
}));
