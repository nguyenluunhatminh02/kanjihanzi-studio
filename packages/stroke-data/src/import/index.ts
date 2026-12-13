/**
 * Stroke data import pipeline (PRD section 21.3).
 *
 * Flow: parse → normalize identity → normalize coordinates → validate →
 * generate preview asset → write versioned path.
 */

import type {
  DatasetProvenance,
  FailedEntry,
  ImportedEntry,
  NormalizedRecord,
  NormalizedStroke,
  PipelineOptions,
  PipelineResult,
  SourceRecord,
  StrokeSourceAdapter,
  ValidationIssue,
} from './types';
import { normalizeIdentity } from './normalize/identity';
import { normalizeCoordinates } from './normalize/coordinates';
import { validateSourceRecord, validateNormalizedRecord } from './validate';
import { writePreviewAsset } from './write';

const DEFAULT_OUTPUT_ROOT = './strokes-out';
const DEFAULT_DATASET_VERSION = 'unversioned';
const DEFAULT_WRITING_STANDARD = 'UNSPECIFIED';

/**
 * Normalize a SourceRecord into a NormalizedRecord.
 * Identity fields are canonicalized; coordinates are mapped to 0..1.
 */
export function normalizeRecord(
  record: SourceRecord,
  options?: Pick<PipelineOptions, 'defaultDatasetVersion' | 'defaultWritingStandard'>,
): NormalizedRecord {
  const defaultVersion = options?.defaultDatasetVersion ?? DEFAULT_DATASET_VERSION;
  const defaultStandard = options?.defaultWritingStandard ?? DEFAULT_WRITING_STANDARD;

  const identity = normalizeIdentity({
    languageCode: record.identity.languageCode,
    scriptVariant: record.identity.scriptVariant,
    unicode: record.identity.unicode,
    glyph: record.identity.glyph,
    characterId: record.identity.characterId,
    writingStandard:
      record.identity.writingStandard && record.identity.writingStandard !== ''
        ? record.identity.writingStandard
        : defaultStandard,
  });

  const cs = record.coordinateSystem;
  const strokes: NormalizedStroke[] = record.strokes.map((stroke) => {
    const centerline = normalizeCoordinates(stroke.centerline, cs);
    const startRaw = stroke.startAnchor ?? centerline[0] ?? { x: 0, y: 0 };
    const endRaw =
      stroke.endAnchor ?? centerline[centerline.length - 1] ?? { x: 0, y: 0 };
    const startAnchor = normalizeCoordinates([startRaw], cs)[0] ?? { x: 0, y: 0 };
    const endAnchor = normalizeCoordinates([endRaw], cs)[0] ?? { x: 0, y: 0 };

    return {
      index: stroke.index,
      centerline,
      startAnchor,
      endAnchor,
      outlinePath: stroke.outlinePath,
      directionVerified: stroke.directionVerified ?? false,
      qualityStatus: stroke.qualityStatus ?? 'UNVERIFIED',
    };
  });

  const datasetVersion =
    record.datasetVersion && record.datasetVersion !== ''
      ? record.datasetVersion
      : defaultVersion;

  return {
    identity,
    coordinateSystem: cs,
    datasetVersion,
    strokeCount: record.strokeCount,
    strokes,
  };
}

/**
 * Run the full import pipeline over a source document.
 *
 * @param adapter  Source format adapter.
 * @param provenance Dataset provenance (PRD 21.2).
 * @param content  Raw source content (string or bytes).
 * @param outputRoot  Directory to write preview assets under.
 * @param options  Optional pipeline settings.
 */
export async function runImportPipeline(
  adapter: StrokeSourceAdapter,
  provenance: DatasetProvenance,
  content: string | Uint8Array,
  outputRoot: string = DEFAULT_OUTPUT_ROOT,
  options?: PipelineOptions,
): Promise<PipelineResult> {
  const parseResult = adapter.parse(content);
  const warnings: string[] = [...parseResult.warnings];
  const imported: ImportedEntry[] = [];
  const errors: FailedEntry[] = [];

  for (const sourceRecord of parseResult.records) {
    const characterId =
      sourceRecord.identity.characterId ||
      sourceRecord.identity.glyph ||
      sourceRecord.identity.unicode ||
      'unknown';
    const glyph = sourceRecord.identity.glyph;

    // Step D: validate source shape, then normalize identity + coordinates.
    const sourceIssues = validateSourceRecord(sourceRecord);
    if (sourceIssues.length > 0) {
      errors.push({
        characterId,
        glyph,
        issues: sourceIssues,
        warnings: [],
      });
      continue;
    }

    let normalized: NormalizedRecord;
    try {
      normalized = normalizeRecord(sourceRecord, options);
    } catch (err) {
      const message = err instanceof Error ? err.message : String(err);
      errors.push({
        characterId,
        glyph,
        issues: [{ code: 'IDENTITY_NORMALIZATION_FAILED', message }],
        warnings: [],
      });
      continue;
    }

    // Step F: validate normalized geometry.
    const issues: ValidationIssue[] = validateNormalizedRecord(normalized);
    if (issues.length > 0) {
      errors.push({
        characterId: normalized.identity.characterId,
        glyph: normalized.identity.glyph,
        issues,
        warnings: [],
      });
      continue;
    }

    // Step G/H: generate preview asset and write versioned path.
    try {
      const writeResult = await writePreviewAsset(
        normalized,
        outputRoot,
        provenance,
      );
      imported.push({
        characterId: normalized.identity.characterId,
        glyph: normalized.identity.glyph,
        unicode: normalized.identity.unicode,
        strokeCount: normalized.strokeCount,
        assetPath: writeResult.preview.assetPath,
        checksum: writeResult.checksum,
      });
    } catch (err) {
      const message = err instanceof Error ? err.message : String(err);
      errors.push({
        characterId: normalized.identity.characterId,
        glyph: normalized.identity.glyph,
        issues: [{ code: 'WRITE_FAILED', message }],
        warnings: [],
      });
    }
  }

  return {
    success: errors.length === 0,
    imported,
    failed: errors,
    warnings,
    errors,
  };
}
