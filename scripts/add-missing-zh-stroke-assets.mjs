#!/usr/bin/env node
/**
 * One-off: convert the 9 zh seed characters that exist in characters.ts
 * (and the DB) but were missing from seed/zh/index.json, so the
 * hanzi-writer ingest never converted them. They currently have only
 * synthetic UNVERIFIED stroke sets in the database.
 *
 * For each target glyph:
 *   1. Read packages/stroke-data/sources/hanziwriter/U+XXXX.json
 *   2. Convert to internal CharacterStrokeData (same rules as ingest-hanziwriter.mjs)
 *   3. Write packages/stroke-data/seed/zh/simplified/U+XXXX.json
 *   4. Upsert an entry into seed/zh/index.json (qualityStatus REVIEWED,
 *      datasetVersion hanziwriter-2.0.1)
 *
 * Then prints the asset_key paths + checksums the DB rows should use.
 *
 * Run from repo root: node scripts/add-missing-zh-stroke-assets.mjs
 */

import { readFileSync, writeFileSync, existsSync, mkdirSync } from 'node:fs';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { createHash } from 'node:crypto';

const root = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const HW_DIR = join(root, 'packages/stroke-data/sources/hanziwriter');
const SEED_ZH_ROOT = join(root, 'packages/stroke-data/seed/zh');
const SEED_INDEX_PATH = join(SEED_ZH_ROOT, 'index.json');
const SIMPLIFIED_DIR = join(SEED_ZH_ROOT, 'simplified');

const DATASET_VERSION = 'hanziwriter-2.0.1';
const GENERATOR_ID = 'hanzi-writer-data@2.0.1';
const GRID = 1024;

const TARGETS = [
  { glyph: '个', unicode: 'U+4E2A' },
  { glyph: '会', unicode: 'U+4F1A' },
  { glyph: '到', unicode: 'U+5230' },
  { glyph: '就', unicode: 'U+5C31' },
  { glyph: '说', unicode: 'U+8BF4' },
  { glyph: '都', unicode: 'U+90FD' },
  { glyph: '石', unicode: 'U+77F3' },
  { glyph: '金', unicode: 'U+91D1' },
  { glyph: '要', unicode: 'U+8981' },
];

function round4(n) {
  return Math.round(n * 10000) / 10000;
}

function clamp01(n) {
  if (!Number.isFinite(n)) return 0;
  return Math.min(1, Math.max(0, n));
}

function normalizeMedians(medians) {
  return medians.map((median) =>
    median.map(([x, y]) => ({
      x: round4(clamp01(x / GRID)),
      y: round4(clamp01(y / GRID)),
    })),
  );
}

function canonicalize(value) {
  if (Array.isArray(value)) return value.map(canonicalize);
  if (value !== null && typeof value === 'object') {
    const result = {};
    for (const key of Object.keys(value).sort()) {
      const entry = value[key];
      if (entry !== undefined) result[key] = canonicalize(entry);
    }
    return result;
  }
  return value;
}

function computeChecksum(value) {
  const json = JSON.stringify(canonicalize(value));
  const hex = createHash('sha256').update(json, 'utf8').digest('hex');
  return `sha256:${hex}`;
}

function deterministicCharacterId(namespace, key) {
  const parts = [];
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

function convertHanziWriter(hwData, glyph, scriptVariant, writingStandard) {
  const medians = normalizeMedians(hwData.medians);
  const strokes = hwData.strokes;

  if (medians.length !== strokes.length) {
    throw new Error(`${glyph}: strokes/medians count mismatch`);
  }

  const strokeRecords = medians.map((centerline, i) => {
    if (centerline.length < 2) {
      throw new Error(`${glyph}: median ${i} has fewer than 2 points`);
    }
    return {
      index: i,
      centerline,
      startAnchor: centerline[0],
      endAnchor: centerline[centerline.length - 1],
      outlinePath: strokes[i],
      directionVerified: true,
      qualityStatus: 'REVIEWED',
    };
  });

  const unicodeSequence = glyph && strokes ? undefined : undefined;
  return { medians, strokeRecords, strokes };
}

function main() {
  if (!existsSync(HW_DIR)) {
    console.error(`missing sources dir: ${HW_DIR}`);
    process.exit(1);
  }

  const index = JSON.parse(readFileSync(SEED_INDEX_PATH, 'utf8'));
  const byUnicode = new Map(index.characters.map((c) => [c.unicodeSequence.toUpperCase(), c]));
  const byGlyph = new Map(index.characters.map((c) => [c.glyph, c]));

  mkdirSync(SIMPLIFIED_DIR, { recursive: true });

  const results = [];

  for (const t of TARGETS) {
    const hwPath = join(HW_DIR, `${t.unicode}.json`);
    if (!existsSync(hwPath)) {
      console.error(`MISSING source for ${t.glyph} ${t.unicode}`);
      process.exit(1);
    }

    const hwData = JSON.parse(readFileSync(hwPath, 'utf8'));
    if (!Array.isArray(hwData.strokes) || !Array.isArray(hwData.medians)) {
      console.error(`${t.glyph}: invalid hanzi-writer shape`);
      process.exit(1);
    }
    if (hwData.strokes.length !== hwData.medians.length) {
      console.error(`${t.glyph}: strokes/medians mismatch`);
      process.exit(1);
    }

    const medians = normalizeMedians(hwData.medians);
    const strokeRecords = medians.map((centerline, i) => {
      if (centerline.length < 2) {
        throw new Error(`${t.glyph}: median ${i} too short`);
      }
      return {
        index: i,
        centerline,
        startAnchor: centerline[0],
        endAnchor: centerline[centerline.length - 1],
        outlinePath: hwData.strokes[i],
        directionVerified: true,
        qualityStatus: 'REVIEWED',
      };
    });

    // Preserve characterId from existing index entry if present; else derive.
    let characterId;
    const existing = byUnicode.get(t.unicode) || byGlyph.get(t.glyph);
    if (existing && existing.characterId) {
      characterId = existing.characterId;
    } else {
      characterId = deterministicCharacterId('hanziwriter:CHINESE_SIMPLIFIED', t.unicode);
    }

    const asset = {
      characterId,
      glyph: t.glyph,
      scriptVariant: 'CHINESE_SIMPLIFIED',
      writingStandard: 'GB_standard',
      datasetVersion: DATASET_VERSION,
      languageCode: 'zh',
      coordinateSystem: { width: GRID, height: GRID },
      strokeCount: strokeRecords.length,
      strokes: strokeRecords,
      directionVerified: true,
      qualityStatus: 'REVIEWED',
      source: {
        name: 'hanzi-writer-data',
        url: 'https://github.com/chanind/hanzi-writer-data',
        license: 'Arphic Public License (APL)',
        version: '2.0.1',
      },
    };

    const checksum = computeChecksum(asset);
    const outPath = join(SIMPLIFIED_DIR, `${t.unicode}.json`);
    writeFileSync(outPath, JSON.stringify(asset, null, 2) + '\n', 'utf8');

    const relPath = `simplified/${t.unicode}.json`;
    const indexEntry = {
      glyph: t.glyph,
      unicodeSequence: t.unicode,
      characterId,
      scriptVariant: 'CHINESE_SIMPLIFIED',
      writingStandard: 'GB_standard',
      strokeCount: asset.strokeCount,
      qualityStatus: 'REVIEWED',
      path: relPath,
    };

    // Replace or append in index
    const idx = index.characters.findIndex(
      (c) => c.unicodeSequence.toUpperCase() === t.unicode || c.glyph === t.glyph,
    );
    if (idx >= 0) {
      index.characters[idx] = indexEntry;
    } else {
      index.characters.push(indexEntry);
    }

    results.push({
      glyph: t.glyph,
      unicode: t.unicode,
      characterId,
      strokeCount: asset.strokeCount,
      checksum,
      assetKeyBase: `CHINESE_SIMPLIFIED/${characterId}/${DATASET_VERSION}/${checksum}.json`,
      outPath,
    });
  }

  // Recompute counts
  const simplifiedCount = index.characters.filter(
    (c) => c.scriptVariant === 'CHINESE_SIMPLIFIED',
  ).length;
  const traditionalCount = index.characters.filter(
    (c) => c.scriptVariant === 'CHINESE_TRADITIONAL',
  ).length;
  index.counts = {
    simplified: simplifiedCount,
    traditional: traditionalCount,
    total: index.characters.length,
  };
  index.datasetVersion = DATASET_VERSION;
  index.generator = GENERATOR_ID;

  writeFileSync(SEED_INDEX_PATH, JSON.stringify(index, null, 2) + '\n', 'utf8');

  console.log('Added/updated stroke assets:');
  for (const r of results) {
    console.log(`  ${r.glyph} ${r.unicode} strokes=${r.strokeCount} characterId=${r.characterId}`);
    console.log(`    asset_key=${r.assetKeyBase}`);
    console.log(`    checksum=${r.checksum}`);
  }
  console.log(
    `\nIndex now: simplified=${simplifiedCount} traditional=${traditionalCount} total=${index.characters.length}`,
  );
  console.log(
    'Next: run scripts/sync-db-stroke-sets.mjs (or SQL below) to point DB rows at these assets.',
  );
}

main();
