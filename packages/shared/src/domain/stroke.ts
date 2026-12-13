/**
 * Canvas input, normalization and reference stroke data (PRD sections 16.4–16.8).
 */

import type { ScriptVariant, StrokeQualityStatus } from './types';

/** Normalized canvas point in the 0..1 coordinate space (PRD section 16.5). */
export interface NormalizedPoint {
  /** Horizontal position in [0, 1]. */
  x: number;
  /** Vertical position in [0, 1]. */
  y: number;
}

/** Raw pointer sample captured during an active stroke (PRD section 16.4). */
export interface PointerSample {
  x: number;
  y: number;
  /** Epoch milliseconds. */
  timestamp: number;
  /** Optional stylus/pressure value; not mandatory. */
  pressure?: number;
}

/** One completed user stroke from pointerdown to pointerup (PRD section 16.4). */
export interface UserStroke {
  id: string;
  points: PointerSample[];
  startedAt: number;
  endedAt: number;
}

/** Declared coordinate system of a stroke asset (PRD section 16.8). */
export interface StrokeCoordinateSystem {
  width: number;
  height: number;
}

/** Reference stroke geometry used for evaluation (PRD section 16.8). */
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

/** Versioned internal stroke dataset, independent of source format (PRD section 16.8). */
export interface CharacterStrokeData {
  characterId: string;
  scriptVariant: ScriptVariant;
  writingStandard: string;
  datasetVersion: string;
  coordinateSystem: StrokeCoordinateSystem;
  strokeCount: number;
  strokes: ReferenceStroke[];
  /** Provenance: dataset source name (e.g. "KanjiVG", "hanzi-writer-data"). */
  sourceName?: string;
  /** Provenance: set-level validation status of the stroke dataset. */
  qualityStatus?: StrokeQualityStatus;
}

/** Stroke-level evaluation error codes (PRD section 17.10). */
export type StrokeErrorCode =
  | 'WRONG_ORDER'
  | 'WRONG_DIRECTION'
  | 'START_POINT_MISMATCH'
  | 'END_POINT_MISMATCH'
  | 'SHAPE_MISMATCH'
  | 'STROKE_TOO_SHORT'
  | 'STROKE_TOO_LONG'
  | 'INSUFFICIENT_COVERAGE';

/** Numeric diagnostics produced by the evaluator (PRD section 17.10). */
export interface StrokeEvaluationMetrics {
  startDistance?: number;
  endDistance?: number;
  trajectoryDistance?: number;
  directionSimilarity?: number;
  lengthRatio?: number;
  coverage?: number;
}

/** Result of evaluating a single user stroke against its reference (PRD section 17.10). */
export interface StrokeEvaluation {
  strokeIndex: number;
  passed: boolean;
  score: number;
  errors: StrokeErrorCode[];
  metrics: StrokeEvaluationMetrics;
}

/** Per-stroke result as submitted with a practice attempt (PRD section 20.6). */
export interface AttemptStrokeResult {
  strokeIndex: number;
  score: number;
  passed: boolean;
  errors: StrokeErrorCode[];
  metrics?: StrokeEvaluationMetrics;
}
