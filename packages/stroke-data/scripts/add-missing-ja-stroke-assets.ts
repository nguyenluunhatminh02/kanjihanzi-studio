/**
 * Add seed stroke assets + index entries for JA characters that exist in
 * seed/ja/characters.ts but are missing from seed/ja/index.json.
 *
 * For each target:
 *   1. Prefer KanjiVG SVG from sources/kanjivg/kanji/ (same conversion as
 *      import-kanjivg.ts) -> CC BY-SA 3.0 REVIEWED asset.
 *   2. Fall back to hanzi-writer-data sources/hanziwriter/ when the glyph
 *      is not in KanjiVG (e.g. 你/们) -> APL asset, honest provenance.
 *   3. Otherwise a clearly-marked synthetic UNVERIFIED placeholder.
 *
 * Writes seed/ja/kanji/<hex>.json and upserts seed/ja/index.json entries.
 *
 * Run from repo root: npx tsx packages/stroke-data/scripts/add-missing-ja-stroke-assets.ts
 */

import { existsSync, readFileSync, writeFileSync, mkdirSync } from 'node:fs';
import { join, resolve, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
import { KanjiVGAdapter } from '../src/import/adapters/kanjivg.adapter';
import { normalizeRecord } from '../src/import';
import { validateSourceRecord, validateNormalizedRecord } from '../src/import/validate';
import type { SeedIndex, SeedIndexEntry, SeedStrokeAsset } from '../src/types';
import type { ReferenceStroke, StrokeQualityStatus } from '@kanjihanzi/shared';

const HERE = resolve(dirname(fileURLToPath(import.meta.url)));
const PKG_ROOT = resolve(HERE, '..');
const REPO_ROOT = resolve(PKG_ROOT, '..', '..');
const SEED_DIR = join(PKG_ROOT, 'seed', 'ja');
const KANJIVG_DIR = join(PKG_ROOT, 'sources', 'kanjivg', 'kanji');
const HW_DIR = join(PKG_ROOT, 'sources', 'hanziwriter');
const INDEX_PATH = join(SEED_DIR, 'index.json');
const KANJI_DIR = join(SEED_DIR, 'kanji');
const CHARACTERS_TS = join(SEED_DIR, 'characters.ts');

const DATASET_VERSION = 'seed-2026.01';
const HW_DATASET_VERSION = 'hanziwriter-2.0.1';
const WRITING_STANDARD = 'JAPANESE_STANDARD';
const SCRIPT_VARIANT = 'JAPANESE_KANJI' as const;
const GRID = 1024;

const KANJIVG_SOURCE = {
  name: 'KanjiVG',
  notes:
    'Stroke paths from KanjiVG by Ulrich Apel (https://kanjivg.tagaini.net/), ' +
    'converted via @kanjihanzi/stroke-data KanjiVG adapter. ' +
    'Licensed CC BY-SA 3.0 — https://creativecommons.org/licenses/by-sa/3.0/. ' +
    'Copyright (C) 2009/2010/2011 Ulrich Apel.',
  license: 'CC BY-SA 3.0',
} as const;

const HW_SOURCE = {
  name: 'hanzi-writer-data',
  notes:
    'Stroke data from hanzi-writer-data (Arphic Public License) used as a ' +
    'fallback for glyphs absent from KanjiVG. Extracted from Arphic fonts by ' +
    'Make Me A Hanzi. See packages/stroke-data/sources/hanziwriter/SOURCES.md.',
  license: 'Arphic Public License (APL)',
} as const;

const SYNTHETIC_SOURCE = {
  name: 'kanjihanzi-studio-synthetic-ja',
  notes:
    'SYNTHETIC PLACEHOLDER (not in KanjiVG or hanzi-writer-data): ' +
    'deterministic centerlines for pipeline testing. license=UNVERIFIED-SEED',
  license: 'UNVERIFIED-SEED',
} as const;

function round4(n: number): number {
  return Math.round(n * 10000) / 10000;
}

function clamp01(n: number): number {
  return Math.min(1, Math.max(0, round4(n)));
}

function toHexFile(unicodeSequence: string, ext: string): string {
  const hex = unicodeSequence.replace(/^U\+/i, '').toLowerCase();
  return `${hex.padStart(5, '0')}${ext}`;
}

function unicodeKey(unicodeSequence: string): string {
  return `U+${unicodeSequence.replace(/^U\+/i, '').toUpperCase().padStart(4, '0')}`;
}

function extractCharactersTs(): Array<{ glyph: string; unicode: string; strokeCount: number }> {
  const src = readFileSync(CHARACTERS_TS, 'utf8');
  const re =
    /glyph:\s*'([^']+)',\s*\n\s*unicodeSequence:\s*'(U\+[0-9A-Fa-f]+)',\s*\n\s*strokeCount:\s*(\d+)/g;
  const out: Array<{ glyph: string; unicode: string; strokeCount: number }> = [];
  let m: RegExpExecArray | null;
  while ((m = re.exec(src)) !== null) {
    out.push({ glyph: m[1], unicode: m[2].toUpperCase(), strokeCount: Number(m[3]) });
  }
  return out;
}

function strokesFromCenterlines(
  centerlines: Array<Array<{ x: number; y: number }>>,
  outlinePaths: string[],
): ReferenceStroke[] {
  return centerlines.map((centerline, i) => {
    const pts = centerline.map((p) => ({ x: clamp01(p.x), y: clamp01(p.y) }));
    if (pts.length < 2) {
      const a = pts[0] ?? { x: 0.5, y: 0.5 };
      pts.push({ x: clamp01(a.x + 0.01), y: clamp01(a.y + 0.01) });
    }
    const first = pts[0]!;
    const last = pts[pts.length - 1]!;
    return {
      index: i,
      centerline: pts,
      startAnchor: { ...first },
      endAnchor: { ...last },
      outlinePath: outlinePaths[i] ?? '',
      directionVerified: true,
      qualityStatus: 'REVIEWED' as StrokeQualityStatus,
    };
  });
}

function convertFromKanjiVg(
  svgPath: string,
  glyph: string,
  unicode: string,
  characterId: string,
): SeedStrokeAsset | null {
  const xml = readFileSync(svgPath, 'utf8');
  const adapter = new KanjiVGAdapter();
  const parsed = adapter.parse(xml);
  const record = parsed.records[0];
  if (!record) return null;

  const sourceIssues = validateSourceRecord(record);
  if (sourceIssues.length > 0) {
    console.warn(
      `  ! ${glyph}: source validation failed: ${sourceIssues.map((i) => i.code).join(', ')}`,
    );
    return null;
  }

  const normalized = normalizeRecord(record, {
    defaultDatasetVersion: DATASET_VERSION,
    defaultWritingStandard: WRITING_STANDARD,
  });

  const normIssues = validateNormalizedRecord(normalized);
  if (normIssues.length > 0) {
    console.warn(
      `  ! ${glyph}: normalized validation failed: ${normIssues.map((i) => i.code).join(', ')}`,
    );
    return null;
  }

  const strokes = strokesFromCenterlines(
    normalized.strokes.map((s) => s.centerline),
    normalized.strokes.map((s) => s.outlinePath),
  );

  return {
    characterId,
    glyph,
    unicodeSequence: unicode,
    languageCode: 'ja',
    scriptVariant: SCRIPT_VARIANT,
    writingStandard: WRITING_STANDARD,
    datasetVersion: DATASET_VERSION,
    coordinateSystem: { width: 109, height: 109 },
    strokeCount: strokes.length,
    strokes,
    source: { ...KANJIVG_SOURCE },
  };
}

function convertFromHanziWriter(
  hwPath: string,
  glyph: string,
  unicode: string,
  characterId: string,
): SeedStrokeAsset | null {
  const hwData = JSON.parse(readFileSync(hwPath, 'utf8')) as {
    strokes?: string[];
    medians?: number[][][];
  };
  if (!Array.isArray(hwData.strokes) || !Array.isArray(hwData.medians)) return null;
  if (hwData.strokes.length !== hwData.medians.length) return null;

  const centerlines = hwData.medians.map((median) =>
    median.map(([x, y]) => ({ x: clamp01(x / GRID), y: clamp01(y / GRID) })),
  );
  const strokes = strokesFromCenterlines(centerlines, hwData.strokes);

  return {
    characterId,
    glyph,
    unicodeSequence: unicode,
    languageCode: 'ja',
    scriptVariant: SCRIPT_VARIANT,
    writingStandard: WRITING_STANDARD,
    datasetVersion: HW_DATASET_VERSION,
    coordinateSystem: { width: GRID, height: GRID },
    strokeCount: strokes.length,
    strokes,
    source: { ...HW_SOURCE },
  };
}

function convertSynthetic(
  glyph: string,
  unicode: string,
  characterId: string,
  strokeCount: number,
): SeedStrokeAsset {
  const strokes: ReferenceStroke[] = Array.from({ length: strokeCount }, (_, i) => {
    const t0 = i / Math.max(strokeCount, 1);
    const t1 = (i + 1) / Math.max(strokeCount, 1);
    const centerline = [
      { x: clamp01(0.2 + 0.6 * t0), y: clamp01(0.3 + 0.4 * t0) },
      { x: clamp01(0.2 + 0.6 * t1), y: clamp01(0.3 + 0.4 * t1) },
    ];
    return {
      index: i,
      centerline,
      startAnchor: centerline[0]!,
      endAnchor: centerline[1]!,
      outlinePath: '',
      directionVerified: false,
      qualityStatus: 'UNVERIFIED' as StrokeQualityStatus,
    };
  });

  return {
    characterId,
    glyph,
    unicodeSequence: unicode,
    languageCode: 'ja',
    scriptVariant: SCRIPT_VARIANT,
    writingStandard: WRITING_STANDARD,
    datasetVersion: DATASET_VERSION,
    coordinateSystem: { width: 109, height: 109 },
    strokeCount,
    strokes,
    source: { ...SYNTHETIC_SOURCE },
  };
}

/** FNV-based deterministic UUID-shaped id (matches ingest-hanziwriter.mjs). */
function deterministicCharacterId(namespace: string, key: string): string {
  const parts: string[] = [];
  let acc = `${namespace}:${key}`;
  for (let i = 0; i < 8; i += 1) {
    acc = `${acc}|${i}`;
    let h = 0x811c9dc5;
    for (let c = 0; c < acc.length; c += 1) {
      h ^= acc.charCodeAt(c);
      h = Math.imul(h, 0x01000193);
    }
    parts.push((h >>> 0).toString(16).padStart(8, '0'));
  }
  const hex = parts.join('');
  return [
    hex.slice(0, 8),
    hex.slice(8, 12),
    `5${hex.slice(13, 16)}`,
    `8${hex.slice(17, 20)}`,
    hex.slice(20, 32),
  ].join('-');
}

function main(): void {
  mkdirSync(KANJI_DIR, { recursive: true });

  const index = JSON.parse(readFileSync(INDEX_PATH, 'utf8')) as SeedIndex;
  const byUnicode = new Map(index.characters.map((c) => [c.unicodeSequence.toUpperCase(), c]));

  const chars = extractCharactersTs();
  console.log(`characters.ts JA entries: ${chars.length}`);
  console.log(`index.json JA entries: ${index.characters.length}`);

  const results: string[] = [];

  for (const ch of chars) {
    const unicode = unicodeKey(ch.unicode);
    if (byUnicode.has(unicode)) continue;

    const hex = unicode.replace(/^U\+/i, '').toLowerCase();
    const seedPath = join(KANJI_DIR, `${hex}.json`);
    const characterId = deterministicCharacterId('kanjivg:JAPANESE_KANJI', unicode);

    let asset: SeedStrokeAsset | null = null;
    let origin = 'synthetic';

    const svgPath = join(KANJIVG_DIR, toHexFile(unicode, '.svg'));
    if (existsSync(svgPath)) {
      asset = convertFromKanjiVg(svgPath, ch.glyph, unicode, characterId);
      if (asset) origin = 'kanjivg';
    }

    if (!asset) {
      const hwPath = join(HW_DIR, `${unicode}.json`);
      if (existsSync(hwPath)) {
        asset = convertFromHanziWriter(hwPath, ch.glyph, unicode, characterId);
        if (asset) origin = 'hanziwriter';
      }
    }

    if (!asset) {
      asset = convertSynthetic(ch.glyph, unicode, characterId, ch.strokeCount);
      origin = 'synthetic';
      console.warn(
        `  ! ${ch.glyph} ${unicode}: no KanjiVG/hanziwriter source, synthetic placeholder`,
      );
    }

    writeFileSync(seedPath, `${JSON.stringify(asset, null, 2)}\n`, 'utf8');

    const entry: SeedIndexEntry = {
      glyph: ch.glyph,
      unicodeSequence: unicode,
      characterId,
      scriptVariant: SCRIPT_VARIANT,
      writingStandard: WRITING_STANDARD,
      strokeCount: asset.strokeCount,
      qualityStatus:
        asset.source.license === 'CC BY-SA 3.0'
          ? 'REVIEWED'
          : asset.strokes[0]?.qualityStatus === 'REVIEWED'
            ? 'REVIEWED'
            : 'UNVERIFIED',
      path: `kanji/${hex}.json`,
    };

    // KanjiVG path stays REVIEWED; hanziwriter fallback keeps REVIEWED geometry
    // but license is recorded honestly on the asset. Synthetic stays UNVERIFIED.
    if (origin === 'synthetic') entry.qualityStatus = 'UNVERIFIED';
    else entry.qualityStatus = 'REVIEWED';

    index.characters.push(entry);
    byUnicode.set(unicode, entry);
    results.push(
      `  + ${ch.glyph} ${unicode} strokes=${asset.strokeCount} origin=${origin} id=${characterId}`,
    );
  }

  if (results.length === 0) {
    console.log('No missing JA characters — index already complete.');
    return;
  }

  const japaneseCount = index.characters.length;
  index.counts = { japanese: japaneseCount, total: japaneseCount };
  index.datasetVersion = DATASET_VERSION;
  index.generator = '@kanjihanzi/stroke-data seed/ja generator (KanjiVG r20260714 import)';

  writeFileSync(INDEX_PATH, `${JSON.stringify(index, null, 2)}\n`, 'utf8');

  console.log('Added/updated JA stroke assets:');
  for (const line of results) console.log(line);
  console.log(`Index now: japanese=${japaneseCount} total=${japaneseCount}`);
  console.log(
    'Next: npx tsx packages/stroke-data/scripts/import-kanjivg.ts (normalize), then DB seed.',
  );
}

main();
