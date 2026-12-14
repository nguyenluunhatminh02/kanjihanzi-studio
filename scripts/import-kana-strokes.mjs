#!/usr/bin/env node
/**
 * Import kana stroke data into apps/api/public/strokes/HIRAGANA/ and KATAKANA/.
 *
 * Reads JSON files from KANA_SOURCE_DIR (env var), validates each has the
 * expected shape (strokes array with median points), and copies them into the
 * correct scriptVariant directory with UUID naming matching the existing
 * convention: {characterId}/{datasetVersion}/{checksum}.json
 *
 * Licensed kana stroke data sources (DO NOT fabricate data):
 *   - Make Me A Hanzi (https://github.com/skishore/makemeahanzi) — includes
 *     kana under CC BY-SA 3.0 or similar open license
 *   - kanjiVG kana extension (if available under compatible license)
 *   - Custom licensed datasets with explicit permission
 *
 * If KANA_SOURCE_DIR is unset or empty, prints a message and exits 0 (no error
 * — the dataset is not yet licensed).
 *
 * Usage: KANA_SOURCE_DIR=/path/to/kana/json node scripts/import-kana-strokes.mjs
 */

import { readdirSync, readFileSync, writeFileSync, mkdirSync, existsSync, statSync } from 'node:fs';
import { join, dirname, resolve, basename } from 'node:path';
import { fileURLToPath } from 'node:url';
import { createHash } from 'node:crypto';

const __dirname = dirname(fileURLToPath(import.meta.url));
const ROOT = resolve(__dirname, '..');
const STROKES_ROOT = join(ROOT, 'apps', 'api', 'public', 'strokes');

const SOURCE_DIR = process.env.KANA_SOURCE_DIR?.trim();

if (!SOURCE_DIR) {
  console.log('import-kana-strokes: KANA_SOURCE_DIR not set — skipping (dataset not yet licensed)');
  process.exit(0);
}

if (!existsSync(SOURCE_DIR)) {
  console.error(`import-kana-strokes: KANA_SOURCE_DIR does not exist: ${SOURCE_DIR}`);
  process.exit(1);
}

/**
 * Validate a kana stroke JSON file has the expected shape.
 * Returns null on success, error message on failure.
 */
function validateKanaStrokeFile(data, filePath) {
  if (!data || typeof data !== 'object') {
    return `${filePath}: not an object`;
  }
  if (!Array.isArray(data.strokes)) {
    return `${filePath}: missing or invalid 'strokes' array`;
  }
  if (data.strokes.length === 0) {
    return `${filePath}: strokes array is empty`;
  }
  // Check first stroke has median points
  const firstStroke = data.strokes[0];
  if (!firstStroke || !Array.isArray(firstStroke.centerline) || firstStroke.centerline.length < 2) {
    return `${filePath}: first stroke missing valid centerline (need >= 2 points)`;
  }
  // Check centerline points have x/y
  const firstPoint = firstStroke.centerline[0];
  if (!firstPoint || typeof firstPoint.x !== 'number' || typeof firstPoint.y !== 'number') {
    return `${filePath}: centerline points must have numeric x/y`;
  }
  return null;
}

/**
 * Compute deterministic characterId from namespace + key (FNV-based UUID).
 * Must match the existing convention in packages/stroke-data/src/geometry.ts.
 */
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

/**
 * Compute sha256 checksum of a value (stable JSON serialization).
 */
function computeChecksum(value) {
  const json = JSON.stringify(value, Object.keys(value).sort());
  const hex = createHash('sha256').update(json, 'utf8').digest('hex');
  return `sha256:${hex}`;
}

/**
 * Determine scriptVariant from filename or data.
 * Expected: files named like "hiragana_a.json" or "katakana_a.json", or
 * data.scriptVariant field set to HIRAGANA/KATAKANA.
 */
function detectScriptVariant(data, filename) {
  if (data.scriptVariant === 'HIRAGANA' || data.scriptVariant === 'KATAKANA') {
    return data.scriptVariant;
  }
  const lower = filename.toLowerCase();
  if (lower.includes('hiragana')) return 'HIRAGANA';
  if (lower.includes('katakana')) return 'KATAKANA';
  return null;
}

function main() {
  console.log(`import-kana-strokes: reading from ${SOURCE_DIR}`);

  const files = readdirSync(SOURCE_DIR).filter((f) => f.endsWith('.json'));
  if (files.length === 0) {
    console.log('import-kana-strokes: no JSON files found in KANA_SOURCE_DIR');
    process.exit(0);
  }

  let imported = 0;
  let skipped = 0;
  const errors = [];

  for (const filename of files) {
    const filePath = join(SOURCE_DIR, filename);
    if (!statSync(filePath).isFile()) continue;

    let data;
    try {
      data = JSON.parse(readFileSync(filePath, 'utf8'));
    } catch (err) {
      errors.push(`${filename}: invalid JSON (${err.message})`);
      continue;
    }

    const validationError = validateKanaStrokeFile(data, filename);
    if (validationError) {
      errors.push(validationError);
      continue;
    }

    const scriptVariant = detectScriptVariant(data, filename);
    if (!scriptVariant) {
      errors.push(`${filename}: cannot determine scriptVariant (need data.scriptVariant or filename hint)`);
      continue;
    }

    // Extract glyph/unicode from data or filename
    const glyph = data.glyph || basename(filename, '.json');
    const unicodeSequence = data.unicodeSequence || `U+${glyph.codePointAt(0).toString(16).toUpperCase()}`;

    // Generate characterId
    const characterId = data.characterId || deterministicCharacterId(`kana:${scriptVariant}`, unicodeSequence);

    // Dataset version (from data or default)
    const datasetVersion = data.datasetVersion || 'kana-1.0.0';

    // Compute checksum of stroke payload
    const payload = {
      characterId,
      glyph: data.glyph || glyph,
      scriptVariant,
      writingStandard: data.writingStandard || `${scriptVariant}_STANDARD`,
      datasetVersion,
      coordinateSystem: data.coordinateSystem || { width: 1024, height: 1024 },
      strokeCount: data.strokes.length,
      strokes: data.strokes,
    };
    const checksum = computeChecksum(payload);

    // Build output path: {scriptVariant}/{characterId}/{datasetVersion}/{checksum}.json
    const outDir = join(STROKES_ROOT, scriptVariant, characterId, datasetVersion);
    mkdirSync(outDir, { recursive: true });
    const outPath = join(outDir, `${checksum}.json`);

    // Write the asset file
    const asset = {
      ...payload,
      unicodeSequence,
      languageCode: 'ja',
      checksum,
      source: data.source || {
        name: 'kana-import',
        notes: 'Imported via scripts/import-kana-strokes.mjs',
      },
    };
    writeFileSync(outPath, JSON.stringify(asset, null, 2) + '\n', 'utf8');

    imported++;
    console.log(`  ✓ ${scriptVariant} ${glyph} (${unicodeSequence}) → ${outPath}`);
  }

  console.log(`\nimport-kana-strokes: imported ${imported} files, skipped ${skipped}`);
  if (errors.length > 0) {
    console.error(`\nErrors (${errors.length}):`);
    for (const err of errors) {
      console.error(`  ✗ ${err}`);
    }
    process.exit(1);
  }
}

main();
