/**
 * Internal seed JSON adapter (PRD 21.3).
 *
 * Accepts either a single source record object or an array of records in
 * the internal seed shape used by packages/stroke-data/seed/**.
 *
 * Seed record shape:
 * {
 *   id, glyph, unicode, language|languageCode, scriptVariant,
 *   strokeCount, writingStandard, datasetVersion?,
 *   coordinateSystem?: { width, height },
 *   strokes: [{ index, centerline, startAnchor?, endAnchor?, outlinePath?, directionVerified? }]
 * }
 */

import type {
  ParseResult,
  SourceRecord,
  SourceStroke,
  StrokeSourceAdapter,
  RawPoint,
} from '../types';
import { toText } from './registry';

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}

/**
 * Fields recognized by the internal seed schema (see module docblock).
 * An object that contains none of these keys cannot be a seed record and
 * is rejected at parse time instead of surfacing later as a confusing
 * validation failure.
 */
const SEED_SCHEMA_KEYS: readonly string[] = [
  'unicode',
  'unicodeSequence',
  'glyph',
  'id',
  'characterId',
  'language',
  'languageCode',
  'scriptVariant',
  'strokeCount',
  'writingStandard',
  'datasetVersion',
  'coordinateSystem',
  'strokes',
];

function matchesSeedSchema(raw: Record<string, unknown>): boolean {
  return SEED_SCHEMA_KEYS.some((key) => key in raw);
}

function asPoint(value: unknown): RawPoint | undefined {
  if (!isRecord(value)) return undefined;
  const x = value['x'];
  const y = value['y'];
  if (typeof x !== 'number' || typeof y !== 'number') return undefined;
  if (!Number.isFinite(x) || !Number.isFinite(y)) return undefined;
  return { x, y };
}

function asPoints(value: unknown): RawPoint[] {
  if (!Array.isArray(value)) return [];
  const points: RawPoint[] = [];
  for (const item of value) {
    const p = asPoint(item);
    if (p) points.push(p);
  }
  return points;
}

function asCoordinateSystem(value: unknown): { width: number; height: number } {
  if (isRecord(value)) {
    const width = typeof value['width'] === 'number' ? value['width'] : 109;
    const height = typeof value['height'] === 'number' ? value['height'] : 109;
    return { width, height };
  }
  return { width: 109, height: 109 };
}

function parseStroke(raw: unknown, fallbackIndex: number): SourceStroke | undefined {
  if (!isRecord(raw)) return undefined;
  const index = typeof raw['index'] === 'number' ? raw['index'] : fallbackIndex;
  const centerline = asPoints(raw['centerline']);
  const startAnchor = asPoint(raw['startAnchor']);
  const endAnchor = asPoint(raw['endAnchor']);
  const outlinePath =
    typeof raw['outlinePath'] === 'string' && raw['outlinePath'].trim() !== ''
      ? raw['outlinePath']
      : undefined;
  const directionVerified =
    typeof raw['directionVerified'] === 'boolean' ? raw['directionVerified'] : undefined;
  const qualityStatus =
    typeof raw['qualityStatus'] === 'string' ? raw['qualityStatus'] : undefined;

  return {
    index,
    centerline,
    startAnchor,
    endAnchor,
    outlinePath,
    directionVerified,
    qualityStatus: qualityStatus as SourceStroke['qualityStatus'],
  };
}

function parseRecord(raw: unknown, _position: number): SourceRecord | undefined {
  if (!isRecord(raw)) return undefined;
  if (!matchesSeedSchema(raw)) return undefined;

  const unicode = typeof raw['unicode'] === 'string' ? raw['unicode'] : '';
  const glyph = typeof raw['glyph'] === 'string' ? raw['glyph'] : '';
  // Accept both "language" and "languageCode" field names.
  const languageRaw =
    typeof raw['language'] === 'string'
      ? raw['language']
      : typeof raw['languageCode'] === 'string'
        ? raw['languageCode']
        : '';
  const scriptVariant =
    typeof raw['scriptVariant'] === 'string' ? raw['scriptVariant'] : '';
  const id = typeof raw['id'] === 'string' ? raw['id'] : '';
  const strokeCount =
    typeof raw['strokeCount'] === 'number' ? raw['strokeCount'] : 0;
  const writingStandard =
    typeof raw['writingStandard'] === 'string' ? raw['writingStandard'] : '';
  const datasetVersion =
    typeof raw['datasetVersion'] === 'string' ? raw['datasetVersion'] : '';
  const coordinateSystem = asCoordinateSystem(raw['coordinateSystem']);

  const strokesRaw = Array.isArray(raw['strokes']) ? raw['strokes'] : [];
  const strokes: SourceStroke[] = [];
  strokesRaw.forEach((item, idx) => {
    const stroke = parseStroke(item, idx);
    if (stroke) strokes.push(stroke);
  });

  const language = languageRaw as SourceRecord['identity']['languageCode'];

  return {
    identity: {
      characterId: id,
      languageCode: language,
      language,
      scriptVariant: scriptVariant as SourceRecord['identity']['scriptVariant'],
      unicode,
      glyph,
      writingStandard,
    },
    coordinateSystem,
    datasetVersion,
    strokeCount,
    strokes,
  };
}

export class InternalSeedAdapter implements StrokeSourceAdapter {
  readonly name = 'Internal Seed JSON';
  readonly formatId = 'internal-seed';

  parse(content: string | Uint8Array): ParseResult {
    const text = toText(content);
    let parsed: unknown;
    try {
      parsed = JSON.parse(text);
    } catch (err) {
      const message = err instanceof Error ? err.message : String(err);
      throw new Error(`${this.name} failed to parse JSON: ${message}`, { cause: err });
    }

    const items: unknown[] = Array.isArray(parsed) ? parsed : [parsed];
    const records: SourceRecord[] = [];
    const warnings: string[] = [];

    items.forEach((item, index) => {
      const record = parseRecord(item, index);
      if (!record) {
        warnings.push(
          `${this.name}: record at index ${index} does not match the seed schema; skipped`,
        );
        return;
      }
      if (
        record.coordinateSystem.width === 0 ||
        record.coordinateSystem.height === 0
      ) {
        warnings.push(
          `${this.name}: record at index ${index} has zero dimensions in coordinateSystem`,
        );
      }
      records.push(record);
    });

    return { records, warnings };
  }
}

/** Convenience factory. */
export function createInternalSeedAdapter(): InternalSeedAdapter {
  return new InternalSeedAdapter();
}
