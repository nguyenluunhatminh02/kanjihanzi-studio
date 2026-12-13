// Re-export shared types from @kanjihanzi/shared package
// This module will be populated when packages/shared is created

export type Language = 'japanese' | 'chinese';
export type Script = 'simplified' | 'traditional' | 'default';
export type JlptLevel = 'N5' | 'N4' | 'N3' | 'N2' | 'N1';
export type ChineseLevel = 'beginner' | 'elementary' | 'intermediate' | 'advanced';

export interface Character {
  id: string;
  glyph: string;
  language: Language;
  script: Script;
  unicode: string;
  strokeCount: number;
  radical?: string;
}

export interface CharacterReading {
  type: 'onyomi' | 'kunyomi' | 'pinyin' | 'zhuyin';
  value: string;
  primary: boolean;
}

export interface CharacterMeaning {
  language: Language;
  meaning: string;
}

export interface Stroke {
  index: number;
  type: string;
  points: Array<{ x: number; y: number }>;
}

export interface CharacterStrokeData {
  characterId: string;
  version: string;
  strokes: Stroke[];
}

export interface Lesson {
  id: string;
  title: string;
  language: Language;
  level: JlptLevel | ChineseLevel;
  characterIds: string[];
}

export interface UserProgress {
  characterId: string;
  status: 'LEARNING' | 'REVIEW' | 'MASTERED';
  lessonId?: string;
  lastPracticedAt?: string;
  nextReviewAt?: string;
}

// TODO: Import these from @kanjihanzi/shared when package is created
// export * from '@kanjihanzi/shared';
