/**
 * CLI entry: generate seed/zh/** JSON assets and index.json.
 *
 * Run: npm run generate -w @kanjihanzi/stroke-data
 * Deterministic: same inputs always produce byte-identical output.
 */

import { mkdirSync, writeFileSync, rmSync, existsSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { SIMPLIFIED_CATALOG, TRADITIONAL_CATALOG } from './catalog';
import { generateCharacterStrokeData, DATASET_VERSION } from './geometry';
import type { SeedIndex, SeedIndexEntry, SeedStrokeAsset } from './types';

const __dirname = dirname(fileURLToPath(import.meta.url));
const SEED_ZH_ROOT = join(__dirname, '..', 'seed', 'zh');

const GENERATOR_ID = 'kanjihanzi-stroke-seed-zh@seed-2026.01';

function writeJson(path: string, data: unknown): void {
  mkdirSync(dirname(path), { recursive: true });
  // Stable key order via JSON.stringify of constructed objects; 2-space indent.
  writeFileSync(path, `${JSON.stringify(data, null, 2)}\n`, 'utf8');
}

function clearDir(dir: string): void {
  if (existsSync(dir)) {
    rmSync(dir, { recursive: true, force: true });
  }
  mkdirSync(dir, { recursive: true });
}

function unicodeSequenceOf(glyph: string): string {
  const cp = glyph.codePointAt(0);
  return cp !== undefined ? `U+${cp.toString(16).toUpperCase().padStart(4, '0')}` : glyph;
}

function fileNameFor(glyph: string): string {
  return `${unicodeSequenceOf(glyph)}.json`;
}

function generateSet(
  entries: typeof SIMPLIFIED_CATALOG,
  scriptVariant: 'CHINESE_SIMPLIFIED' | 'CHINESE_TRADITIONAL',
  writingStandard: string,
  subdir: 'simplified' | 'traditional',
): SeedIndexEntry[] {
  const outDir = join(SEED_ZH_ROOT, subdir);
  clearDir(outDir);

  const indexEntries: SeedIndexEntry[] = [];

  for (const entry of entries) {
    const asset: SeedStrokeAsset = generateCharacterStrokeData(
      entry,
      scriptVariant,
      writingStandard,
    );
    const fileName = fileNameFor(entry.glyph);
    const relPath = `${subdir}/${fileName}`;
    writeJson(join(outDir, fileName), asset);

    indexEntries.push({
      glyph: asset.glyph,
      unicodeSequence: asset.unicodeSequence,
      characterId: asset.characterId,
      scriptVariant: asset.scriptVariant,
      writingStandard: asset.writingStandard,
      strokeCount: asset.strokeCount,
      qualityStatus: asset.strokes[0]?.qualityStatus ?? 'UNVERIFIED',
      path: relPath,
    });
  }

  return indexEntries;
}

function main(): void {
  mkdirSync(SEED_ZH_ROOT, { recursive: true });

  const simplifiedEntries = generateSet(
    SIMPLIFIED_CATALOG,
    'CHINESE_SIMPLIFIED',
    'GB_standard',
    'simplified',
  );
  const traditionalEntries = generateSet(
    TRADITIONAL_CATALOG,
    'CHINESE_TRADITIONAL',
    'BIG5_standard',
    'traditional',
  );

  const index: SeedIndex = {
    datasetVersion: DATASET_VERSION,
    languageCode: 'zh',
    generator: GENERATOR_ID,
    counts: {
      simplified: simplifiedEntries.length,
      traditional: traditionalEntries.length,
      total: simplifiedEntries.length + traditionalEntries.length,
    },
    characters: [...simplifiedEntries, ...traditionalEntries],
  };

  writeJson(join(SEED_ZH_ROOT, 'index.json'), index);

  console.log(
    `[stroke-data] generated ${index.counts.total} zh seed assets ` +
      `(${index.counts.simplified} simplified, ${index.counts.traditional} traditional) ` +
      `-> ${SEED_ZH_ROOT}`,
  );
}

main();
