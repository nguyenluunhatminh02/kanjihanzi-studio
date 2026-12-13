/**
 * @kanjihanzi/stroke-data — stroke asset format, converters and import pipeline.
 *
 * Contains:
 * - Internal format types (PRD 16.8)
 * - Source-to-normalized conversion, SVG path sampling, centerline
 *   derivation and sha256 checksums (PRD 16.5, 16.8, 21.5)
 * - Validation (PRD 21.4)
 * - Provenance registry (PRD 21.2 / dataset_sources)
 * - Source adapters and import pipeline (PRD 21.3)
 * - Preview asset generation and versioned writes (PRD 21.5)
 */

// Format types (PRD 16.8)
export * from './format';

// Converter errors
export * from './errors';

// Source-to-normalized coordinate conversion (PRD 16.5)
export * from './normalize';

// SVG path parsing and polyline sampling
export * from './svg-path';

// Centerline derivation from outlines (PRD 16.8)
export * from './centerline';

// Immutable asset checksums (PRD 21.5)
export * from './checksum';

// Validation (PRD 21.4)
export * from './validate';

// Provenance (PRD 21.2)
export * from './provenance';

// Import pipeline (PRD 21.3)
export * from './import';
export type {
  RawPoint,
  CoordinateSystem,
  NormalizedIdentity,
  SourceStroke,
  SourceRecord,
  ParseResult,
  StrokeSourceAdapter,
  NormalizedStroke,
  NormalizedRecord,
  PreviewAsset,
  WriteResult,
  ImportedEntry,
  FailedEntry,
  PipelineResult,
  PipelineOptions,
} from './import/types';
export {
  normalizeIdentity,
  normalizeUnicodeToken,
  type IdentityInput,
} from './import/normalize/identity';
export { normalizeCoordinates } from './import/normalize/coordinates';
export {
  stableStringify,
  buildAssetPath,
  generatePreviewAsset,
  type PreviewAssetInput,
} from './import/preview';
export * from './import/write';
export * from './import/validate';
export * from './import/adapters/registry';
export * from './import/adapters/internal-seed.adapter';
export * from './import/adapters/kanjivg.adapter';
export * from './import/adapters/hanziwriter.adapter';
export * from './import/adapters/internal-seed';
export * from './import/adapters/kanjivg-xml';
