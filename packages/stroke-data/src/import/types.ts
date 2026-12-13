/**
 * Stroke data import types (PRD sections 21.2–21.5).
 *
 * The import pipeline converts external source formats into the internal
 * CharacterStrokeData shape used by the practice evaluator.
 */

import type { LanguageCode, ScriptVariant } from '@kanjihanzi/shared';
import type { NormalizedPoint, StrokeQualityStatus } from '@kanjihanzi/shared';

/** Raw point as it may appear in a source file (arbitrary units). */
export interface RawPoint {
  x: number;
  y: number;
}

/** Declared coordinate system of a source asset (PRD section 16.8). */
export interface CoordinateSystem {
  width: number;
  height: number;
}

/** Identity fields resolved from a source record (PRD section 21.3). */
export interface NormalizedIdentity {
  /** Stable character identifier used as the path segment. */
  characterId: string;
  /** BCP-47-ish language code: "ja" or "zh". */
  languageCode: LanguageCode;
  /** Alias of languageCode for SourceRecord consumers. */
  language: LanguageCode;
  /** Explicit script identity. */
  scriptVariant: ScriptVariant;
  /** Canonical Unicode scalar value, e.g. "U+65E5". */
  unicode: string;
  /** The character glyph itself. */
  glyph: string;
  /** Writing standard label, e.g. "JIS" or "GB". */
  writingStandard: string;
}

/** One stroke in a source record before normalization. */
export interface SourceStroke {
  index: number;
  centerline: RawPoint[];
  startAnchor?: RawPoint;
  endAnchor?: RawPoint;
  outlinePath?: string;
  directionVerified?: boolean;
  qualityStatus?: StrokeQualityStatus;
}

/** One parsed character record from a source adapter. */
export interface SourceRecord {
  identity: NormalizedIdentity;
  coordinateSystem: CoordinateSystem;
  datasetVersion: string;
  strokeCount: number;
  strokes: SourceStroke[];
}

/** Result of parsing one source document. */
export interface ParseResult {
  records: SourceRecord[];
  warnings: string[];
}

/**
 * Adapter interface: convert a source document (JSON or XML text) into
 * SourceRecords. Implementations must be pure and deterministic.
 */
export interface StrokeSourceAdapter {
  /** Human-readable adapter name. */
  readonly name: string;
  /** Stable format identifier, e.g. "internal-seed" or "kanjivg-xml". */
  readonly formatId: string;
  /** Parse source content into records and warnings. */
  parse(content: string | Uint8Array): ParseResult;
}

/** Provenance fields required by PRD section 21.2 / dataset_sources. */
export interface DatasetProvenance {
  name: string;
  sourceUrl: string;
  licenseName: string;
  licenseUrl: string;
  copyrightNotice: string;
  version: string;
  importedAt: string;
}

/** A fully normalized stroke ready for validation and preview. */
export interface NormalizedStroke {
  index: number;
  centerline: NormalizedPoint[];
  startAnchor: NormalizedPoint;
  endAnchor: NormalizedPoint;
  outlinePath?: string;
  directionVerified: boolean;
  qualityStatus: StrokeQualityStatus;
}

/** A normalized record after identity + coordinate normalization. */
export interface NormalizedRecord {
  identity: NormalizedIdentity;
  coordinateSystem: CoordinateSystem;
  datasetVersion: string;
  strokeCount: number;
  strokes: NormalizedStroke[];
}

/** Single validation issue (aligned with StrokeDataValidationIssue). */
export interface ValidationIssue {
  code: string;
  message: string;
  strokeIndex?: number;
}

/** Preview asset payload written to the versioned path (PRD 21.5). */
export interface PreviewAsset {
  characterId: string;
  scriptVariant: ScriptVariant;
  writingStandard: string;
  datasetVersion: string;
  coordinateSystem: CoordinateSystem;
  strokeCount: number;
  strokes: NormalizedStroke[];
  /** Content hash, e.g. "sha256:...". */
  checksum: string;
  /** Relative asset key: strokes/{scriptVariant}/{characterId}/{datasetVersion}/{checksum}.json */
  assetPath: string;
  provenance: DatasetProvenance;
}

/** Outcome of writing one preview asset. */
export interface WriteResult {
  assetPath: string;
  checksum: string;
  absolutePath: string;
}

/** One successfully imported character. */
export interface ImportedEntry {
  characterId: string;
  glyph: string;
  unicode: string;
  strokeCount: number;
  assetPath: string;
  checksum: string;
}

/** One failed character import with its validation issues. */
export interface FailedEntry {
  characterId: string;
  glyph: string;
  issues: ValidationIssue[];
  warnings: string[];
}

/** Aggregate result of running the full pipeline over a source document. */
export interface PipelineResult {
  success: boolean;
  imported: ImportedEntry[];
  failed: FailedEntry[];
  warnings: string[];
  errors: FailedEntry[];
}

/** Options accepted by runImportPipeline. */
export interface PipelineOptions {
  /** Root directory for written assets (default: ./strokes-out). */
  outputRoot?: string;
  /** Fallback dataset version when a record omits one (default: "unversioned"). */
  defaultDatasetVersion?: string;
  /** Fallback writing standard when a record omits one (default: "UNSPECIFIED"). */
  defaultWritingStandard?: string;
}
