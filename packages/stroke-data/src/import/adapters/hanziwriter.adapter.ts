/**
 * hanzi-writer-data adapter (PRD 21.3).
 *
 * Converts Make Me A Hanzi / hanzi-writer per-character JSON into the
 * internal SourceRecord shape:
 *
 *   { "strokes": ["M ...", ...], "medians": [[[x, y], ...], ...] }
 *
 * - `medians[i]` is the directional centerline for stroke i → `centerline`
 *   with `directionVerified: true` (medians are authored in stroke order).
 * - `strokes[i]` is the SVG outline path → `outlinePath`.
 * - Coordinates live in a 1024×1024 grid (Make Me A Hanzi).
 *
 * Coordinate system: Make Me A Hanzi / hanzi-writer-data is Y-up (origin at
 * bottom-left). The internal pipeline and canvas renderer are Y-down (origin
 * at top-left), so this adapter flips y during parse: y' = height - y for
 * centerline points and for every y coordinate in the outline path. The
 * declared coordinateSystem remains {width, height} — flipping happens at
 * parse time, not via a runtime transform.
 *
 * Raw hanzi-writer files carry no character identity. Callers either wrap
 * each file with identity fields (glyph, unicode, scriptVariant, ...) or
 * construct the adapter with default identity via {@link HanziWriterAdapterOptions}.
 */

import type {
  ParseResult,
  RawPoint,
  SourceRecord,
  SourceStroke,
  StrokeSourceAdapter,
} from '../types';
import { toText } from './registry';
import { parseSvgPath } from '../../svg-path';

/** Make Me A Hanzi / hanzi-writer drawing grid. */
export const HANZI_WRITER_GRID = { width: 1024, height: 1024 } as const;

/** Dataset version stamped on records when the caller does not supply one. */
export const HANZI_WRITER_DATASET_VERSION = 'hanzi-writer-2.0.1';

/** Optional identity applied when a record omits the corresponding field. */
export interface HanziWriterAdapterOptions {
  languageCode?: string;
  scriptVariant?: string;
  writingStandard?: string;
  characterId?: string;
  glyph?: string;
  unicode?: string;
  datasetVersion?: string;
  qualityStatus?: SourceStroke['qualityStatus'];
}

interface HanziWriterShape {
  strokes: unknown;
  medians: unknown;
  glyph?: unknown;
  unicode?: unknown;
  unicodeSequence?: unknown;
  languageCode?: unknown;
  language?: unknown;
  scriptVariant?: unknown;
  writingStandard?: unknown;
  characterId?: unknown;
  id?: unknown;
  datasetVersion?: unknown;
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}

function asString(value: unknown): string | undefined {
  return typeof value === 'string' && value.trim() !== '' ? value : undefined;
}

function codepointToGlyph(hex: string): string {
  const clean = hex.replace(/^U\+/i, '').replace(/^0x/i, '');
  const code = Number.parseInt(clean, 16);
  if (!Number.isFinite(code) || code < 0 || code > 0x10ffff) return '';
  if (code >= 0xd800 && code <= 0xdfff) return '';
  try {
    return String.fromCodePoint(code);
  } catch {
    return '';
  }
}

function glyphToUnicode(glyph: string): string {
  const cp = glyph.codePointAt(0);
  if (cp === undefined) return '';
  return `U+${cp.toString(16).toUpperCase().padStart(4, '0')}`;
}

function clamp(value: number, max: number): number {
  if (!Number.isFinite(value)) return 0;
  return Math.min(max, Math.max(0, value));
}

function toRawPoint(pair: unknown, grid: { width: number; height: number }): RawPoint | undefined {
  if (!Array.isArray(pair) || pair.length < 2) return undefined;
  const [x, y] = pair;
  if (typeof x !== 'number' || typeof y !== 'number') return undefined;
  if (!Number.isFinite(x) || !Number.isFinite(y)) return undefined;
  // hanzi-writer-data uses Y-up (0,0 at bottom-left) but the canvas renderer
  // expects Y-down (0,0 at top-left). Flip y here so coordinates align.
  return { x: clamp(x, grid.width), y: clamp(grid.height - y, grid.height) };
}

function hasHanziWriterShape(raw: unknown): raw is HanziWriterShape {
  return isRecord(raw) && Array.isArray(raw['strokes']) && Array.isArray(raw['medians']);
}

/**
 * Flip an SVG path's y coordinates from Y-up to Y-down by height.
 * Parses to absolute commands, mirrors each y coordinate, re-serializes.
 * Returns the original path unchanged if parsing fails.
 */
function flipPathY(d: string, height: number): string {
  try {
    const cmds = parseSvgPath(d);
    const flip = (y: number): number => height - y;
    const flipped: string[] = [];
    for (const c of cmds) {
      switch (c.type) {
        case 'M':
        case 'L':
        case 'T':
          flipped.push(`${c.type} ${c.x} ${flip(c.y)}`);
          break;
        case 'H':
          flipped.push(`H ${c.x}`);
          break;
        case 'V':
          flipped.push(`V ${flip(c.y)}`);
          break;
        case 'C':
          flipped.push(
            `C ${c.x1} ${flip(c.y1)} ${c.x2} ${flip(c.y2)} ${c.x} ${flip(c.y)}`,
          );
          break;
        case 'S':
          flipped.push(`S ${c.x2} ${flip(c.y2)} ${c.x} ${flip(c.y)}`);
          break;
        case 'Q':
          flipped.push(`Q ${c.x1} ${flip(c.y1)} ${c.x} ${flip(c.y)}`);
          break;
        case 'A':
          // Reflecting y across a horizontal axis inverts the sweep direction.
          flipped.push(
            `A ${c.rx} ${c.ry} ${c.rotation} ${c.largeArc ? 1 : 0} ${c.sweep ? 0 : 1} ${c.x} ${flip(c.y)}`,
          );
          break;
        case 'Z':
          flipped.push('Z');
          break;
      }
    }
    return flipped.join(' ');
  } catch {
    return d;
  }
}

function parseRecord(
  raw: unknown,
  options: HanziWriterAdapterOptions,
  position: number,
  warnings: string[],
): SourceRecord | undefined {
  if (!hasHanziWriterShape(raw)) return undefined;

  const strokesRaw = raw['strokes'] as unknown[];
  const mediansRaw = raw['medians'] as unknown[];

  if (strokesRaw.length !== mediansRaw.length) {
    warnings.push(
      `hanzi-writer record at index ${position}: strokes (${strokesRaw.length}) ` +
        `and medians (${mediansRaw.length}) length mismatch; using the shorter pair`,
    );
  }

  const grid = { ...HANZI_WRITER_GRID };
  const qualityStatus = options.qualityStatus ?? 'REVIEWED';
  const pairCount = Math.min(strokesRaw.length, mediansRaw.length);

  const strokes: SourceStroke[] = [];
  for (let i = 0; i < pairCount; i += 1) {
    const medianRaw = mediansRaw[i];
    if (!Array.isArray(medianRaw)) {
      warnings.push(
        `hanzi-writer record at index ${position}: median ${i} is not an array; skipped`,
      );
      continue;
    }
    const centerline: RawPoint[] = [];
    for (const pair of medianRaw) {
      const point = toRawPoint(pair, grid);
      if (point) centerline.push(point);
    }
    if (centerline.length < 2) {
      warnings.push(
        `hanzi-writer record at index ${position}: median ${i} has fewer than 2 points; skipped`,
      );
      continue;
    }
    const outline = strokesRaw[i];
    const rawOutline = typeof outline === 'string' && outline.trim() !== '' ? outline : undefined;
    if (rawOutline === undefined) {
      warnings.push(
        `hanzi-writer record at index ${position}: stroke ${i} has no SVG path; outline omitted`,
      );
    }
    // Outline lives in the same Y-up source space as the medians; flip it so it
    // stays consistent with the centerline after normalization (Y-down canvas).
    const outlinePath = rawOutline !== undefined ? flipPathY(rawOutline, grid.height) : undefined;
    strokes.push({
      index: strokes.length,
      centerline,
      startAnchor: centerline[0]!,
      endAnchor: centerline[centerline.length - 1]!,
      outlinePath,
      // Medians are authored in writing direction.
      directionVerified: true,
      qualityStatus,
    });
  }

  if (strokes.length === 0) {
    warnings.push(`hanzi-writer record at index ${position}: no usable strokes; skipped`);
    return undefined;
  }

  const glyphField = asString(raw['glyph']) ?? options.glyph;
  const unicodeField =
    asString(raw['unicode']) ?? asString(raw['unicodeSequence']) ?? options.unicode;

  let glyph = glyphField ?? '';
  let unicode = unicodeField ?? '';
  if (glyph === '' && unicode !== '') glyph = codepointToGlyph(unicode);
  if (unicode === '' && glyph !== '') unicode = glyphToUnicode(glyph);
  if (glyph === '' || unicode === '') {
    warnings.push(
      `hanzi-writer record at index ${position}: missing glyph/unicode identity; skipped`,
    );
    return undefined;
  }

  const languageCode =
    asString(raw['languageCode']) ?? asString(raw['language']) ?? options.languageCode ?? 'zh';
  const scriptVariant =
    asString(raw['scriptVariant']) ?? options.scriptVariant ?? 'CHINESE_SIMPLIFIED';
  // Default the writing standard from language/script so bulk imports that
  // wrap raw hanzi-writer JSON never fall back to a wrong standard.
  const defaultStandard =
    languageCode === 'ja' || scriptVariant === 'JAPANESE_KANJI'
      ? 'JAPANESE_STANDARD'
      : 'CHINESE_SIMPLIFIED_STANDARD';
  const writingStandard =
    asString(raw['writingStandard']) ?? options.writingStandard ?? defaultStandard;
  const characterId =
    asString(raw['characterId']) ?? asString(raw['id']) ?? options.characterId ?? glyph;
  const datasetVersion =
    asString(raw['datasetVersion']) ?? options.datasetVersion ?? HANZI_WRITER_DATASET_VERSION;

  return {
    identity: {
      characterId,
      languageCode: languageCode as SourceRecord['identity']['languageCode'],
      language: languageCode as SourceRecord['identity']['language'],
      scriptVariant: scriptVariant as SourceRecord['identity']['scriptVariant'],
      unicode,
      glyph,
      writingStandard,
    },
    coordinateSystem: { ...grid },
    datasetVersion,
    strokeCount: strokes.length,
    strokes,
  };
}

export class HanziWriterAdapter implements StrokeSourceAdapter {
  readonly name = 'Hanzi Writer data (Make Me A Hanzi)';
  readonly formatId = 'hanzi-writer-json';

  constructor(private readonly defaults: HanziWriterAdapterOptions = {}) {}

  parse(content: string | Uint8Array): ParseResult {
    const text = toText(content).trim();
    if (text === '') {
      throw new Error(`${this.name} failed to parse content: empty input`);
    }

    let parsed: unknown;
    try {
      parsed = JSON.parse(text);
    } catch (err) {
      const message = err instanceof Error ? err.message : String(err);
      throw new Error(`${this.name} failed to parse content: ${message}`, { cause: err });
    }

    const items: unknown[] = Array.isArray(parsed) ? parsed : [parsed];
    const records: SourceRecord[] = [];
    const warnings: string[] = [];

    items.forEach((item, index) => {
      const record = parseRecord(item, this.defaults, index, warnings);
      if (record) records.push(record);
    });

    if (records.length === 0 && warnings.length === 0) {
      warnings.push(`${this.name}: input did not match the hanzi-writer {strokes, medians} schema`);
    }

    return { records, warnings };
  }
}

/** Convenience factory with optional identity defaults. */
export function createHanziWriterAdapter(options?: HanziWriterAdapterOptions): HanziWriterAdapter {
  return new HanziWriterAdapter(options);
}
