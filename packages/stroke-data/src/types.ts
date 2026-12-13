/**
 * Seed record types for synthetic stroke assets (PRD section 16.8).
 *
 * Extends the shared CharacterStrokeData contract with glyph identity so
 * each JSON file is self-contained for offline import.
 */

import type {
  CharacterStrokeData,
  NormalizedPoint,
  ScriptVariant,
  StrokeCoordinateSystem,
  StrokeQualityStatus,
} from '@kanjihanzi/shared';

// Re-export shared stroke contracts so package modules import a single local hub.
export type {
  CharacterStrokeData,
  NormalizedPoint,
  ScriptVariant,
  StrokeCoordinateSystem,
  StrokeQualityStatus,
};

/** Self-contained seed asset for one character stroke set. */
export interface SeedStrokeAsset extends CharacterStrokeData {
  /** Human-readable glyph (e.g. "一"). */
  glyph: string;
  /** Unicode notation, e.g. "U+4E00". */
  unicodeSequence: string;
  /** Language track this asset belongs to. */
  languageCode: 'zh' | 'ja';
  /** Provenance label for the synthetic generator. */
  source: {
    name: string;
    notes: string;
    license: string;
  };
}

/** One row in seed index files (seed/zh/index.json, seed/ja/index.json). */
export interface SeedIndexEntry {
  glyph: string;
  unicodeSequence: string;
  characterId: string;
  scriptVariant: ScriptVariant;
  writingStandard: string;
  strokeCount: number;
  qualityStatus: StrokeQualityStatus;
  path: string;
}

/** Index document listing every generated seed asset. */
export interface SeedIndex {
  datasetVersion: string;
  languageCode: 'zh' | 'ja';
  generator: string;
  counts: {
    simplified?: number;
    traditional?: number;
    japanese?: number;
    total: number;
  };
  characters: SeedIndexEntry[];
}
