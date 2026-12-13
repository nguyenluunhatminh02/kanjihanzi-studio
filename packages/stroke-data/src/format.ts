/**
 * Internal stroke asset format types (PRD section 16.8).
 * Independent of any source dataset format.
 */

import type {
  NormalizedPoint,
  ScriptVariant,
  StrokeQualityStatus,
  StrokeCoordinateSystem,
} from '@kanjihanzi/shared';

export type {
  NormalizedPoint,
  ScriptVariant,
  StrokeQualityStatus,
  StrokeCoordinateSystem,
} from '@kanjihanzi/shared';

/** Reference stroke geometry used for evaluation (PRD 16.8). */
export interface ReferenceStroke {
  /** Zero-based stroke index in expected writing order. */
  index: number;
  /** Optional SVG path for outline rendering. */
  outlinePath?: string;
  /** Reference trajectory used for directional evaluation. */
  centerline: NormalizedPoint[];
  startAnchor: NormalizedPoint;
  endAnchor: NormalizedPoint;
  directionVerified: boolean;
  qualityStatus: StrokeQualityStatus;
}

/** Versioned internal stroke dataset, independent of source format (PRD 16.8). */
export interface CharacterStrokeData {
  characterId: string;
  scriptVariant: ScriptVariant;
  writingStandard: string;
  datasetVersion: string;
  coordinateSystem: StrokeCoordinateSystem;
  strokeCount: number;
  strokes: ReferenceStroke[];
}

/** Character metadata context used by validation (PRD 21.4). */
export interface CharacterValidationContext {
  id?: string;
  glyph?: string;
  unicodeSequence?: string;
  languageCode?: string;
  scriptVariant?: string;
  strokeCount?: number;
}

/** Source/license metadata context used by validation (PRD 21.2, 21.4). */
export interface SourceValidationContext {
  name?: string;
  license?: string;
}

/** Full validation context for validateStrokeData. */
export interface StrokeValidationContext {
  character?: CharacterValidationContext;
  source?: SourceValidationContext;
  /** Whether the asset can be rendered in the preview tool (PRD 21.4). */
  renderable?: boolean;
}

/** Single validation issue. */
export interface ValidationIssue {
  code: string;
  message: string;
  strokeIndex?: number;
}

/** Result of validateStrokeData. */
export interface StrokeValidationResult {
  valid: boolean;
  issues: ValidationIssue[];
}
