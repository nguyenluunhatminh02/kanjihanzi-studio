/**
 * Deterministic Japanese Kanji seed dataset generator (PRD section 16.8).
 *
 * Emits seed/ja/kanji/*.json plus a seed/ja/index.json listing all assets.
 *
 * Geometry source priority:
 *   1. Licensed KanjiVG data under sources/kanjivg/ (via scripts/import-kanjivg.ts)
 *      — qualityStatus=REVIEWED, directionVerified=true, license=CC BY-SA 3.0.
 *   2. Synthetic centerlines (UNVERIFIED / UNVERIFIED-SEED) only when KanjiVG
 *      lacks the character; those assets are marked clearly in `source.notes`.
 *
 * Re-running this generator alone rebuilds synthetic assets and would clobber
 * KanjiVG imports — after regenerating, run scripts/import-kanjivg.ts again.
 *
 * Run: npx tsx packages/stroke-data/seed/ja/index.ts
 * Then: npx tsx packages/stroke-data/scripts/import-kanjivg.ts
 */

import { mkdirSync, writeFileSync } from "node:fs";
import { join, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import type { CatalogEntry } from "../../src/catalog";
import {
  generateCharacterStrokeData,
  DATASET_VERSION,
} from "../../src/geometry";
import type { SeedIndex, SeedIndexEntry, SeedStrokeAsset } from "../../src/types";

// ---------------------------------------------------------------------------
// Catalog: 100 beginner Kanji (N5-oriented)
// ---------------------------------------------------------------------------

/**
 * Each entry: [glyph, unicodeHex, strokeCount].
 * Stroke counts follow standard Japanese Kanji dictionaries (JIS X 0208 / Jouyou).
 */
const JA_KANJI_CATALOG: ReadonlyArray<readonly [string, string, number]> = [
  ["一", "4E00", 1],
  ["二", "4E8C", 2],
  ["三", "4E09", 3],
  ["四", "56DB", 5],
  ["五", "4E94", 4],
  ["六", "516D", 4],
  ["七", "4E03", 2],
  ["八", "516B", 2],
  ["九", "4E5D", 2],
  ["十", "5341", 2],
  ["日", "65E5", 4],
  ["月", "6708", 4],
  ["火", "706B", 4],
  ["水", "6C34", 4],
  ["木", "6728", 4],
  ["金", "91D1", 8],
  ["土", "571F", 3],
  ["人", "4EBA", 2],
  ["大", "5927", 3],
  ["小", "5C0F", 3],
  ["中", "4E2D", 4],
  ["上", "4E0A", 3],
  ["下", "4E0B", 3],
  ["左", "5DE6", 5],
  ["右", "53F3", 5],
  ["口", "53E3", 3],
  ["目", "76EE", 5],
  ["耳", "8033", 6],
  ["手", "624B", 4],
  ["足", "8DB3", 7],
  ["本", "672C", 5],
  ["生", "751F", 5],
  ["年", "5E74", 6],
  ["今", "4ECA", 4],
  ["立", "7ACB", 5],
  ["先", "5148", 6],
  ["見", "898B", 7],
  ["行", "884C", 6],
  ["来", "6765", 7],
  ["出", "51FA", 5],
  ["力", "529B", 2],
  ["休", "4F11", 6],
  ["山", "5C71", 3],
  ["川", "5DDD", 3],
  ["田", "7530", 5],
  ["天", "5929", 4],
  ["気", "6C17", 6],
  ["風", "98A8", 9],
  ["雨", "96E8", 8],
  ["雪", "96EA", 11],
  ["空", "7A7A", 8],
  ["花", "82B1", 7],
  ["林", "6797", 8],
  ["森", "68EE", 12],
  ["男", "7537", 7],
  ["女", "5973", 3],
  ["子", "5B50", 3],
  ["学", "5B66", 8],
  ["校", "6821", 10],
  ["名", "540D", 6],
  ["書", "66F8", 10],
  ["読", "8AAD", 14],
  ["話", "8A71", 13],
  ["聞", "805E", 14],
  ["問", "554F", 11],
  ["東", "6771", 8],
  ["西", "897F", 6],
  ["南", "5357", 9],
  ["北", "5317", 5],
  ["駅", "99C5", 14],
  ["町", "753A", 7],
  ["村", "6751", 7],
  ["市", "5E02", 5],
  ["県", "770C", 9],
  ["国", "56FD", 8],
  ["外", "5916", 5],
  ["内", "5185", 4],
  ["前", "524D", 9],
  ["後", "5F8C", 9],
  ["間", "9593", 12],
  ["時", "6642", 10],
  ["分", "5206", 4],
  ["午", "5348", 4],
  ["百", "767E", 6],
  ["千", "5343", 3],
  ["万", "4E07", 3],
  ["円", "5186", 4],
  ["高", "9AD8", 10],
  ["安", "5B89", 6],
  ["新", "65B0", 13],
  ["古", "53E4", 5],
  ["長", "9577", 8],
  ["多", "591A", 6],
  ["少", "5C11", 4],
  ["白", "767D", 5],
  ["黒", "9ED2", 11],
  ["青", "9752", 8],
  ["赤", "8D64", 7],
  ["食", "98DF", 9],
  ["車", "8ECA", 7],
];

if (JA_KANJI_CATALOG.length !== 100) {
  throw new Error(
    `Expected 100 Kanji in JA catalog, got ${JA_KANJI_CATALOG.length}`,
  );
}

// ---------------------------------------------------------------------------
// Generator
// ---------------------------------------------------------------------------

const HERE = resolve(fileURLToPath(import.meta.url), "..");
const OUT_DIR = join(HERE, "kanji");
const INDEX_PATH = join(HERE, "index.json");

const WRITING_STANDARD = "JAPANESE_STANDARD";
const GENERATOR_LABEL = "@kanjihanzi/stroke-data seed/ja generator";
const SOURCE = {
  name: "kanjihanzi-studio-synthetic-ja",
  notes:
    "Deterministic synthetic centerlines for Japanese Kanji seed/pipeline testing. Not a licensed handwriting corpus.",
  license: "UNVERIFIED-SEED",
} as const;

function toCatalogEntry(
  glyph: string,
  unicodeHex: string,
  strokeCount: number,
): CatalogEntry {
  return {
    glyph,
    unicodeHex,
    strokeCount,
    scriptVariant: "JAPANESE_KANJI",
    writingStandard: WRITING_STANDARD,
  };
}

function buildAsset(
  glyph: string,
  unicodeHex: string,
  strokeCount: number,
): SeedStrokeAsset {
  const entry = toCatalogEntry(glyph, unicodeHex, strokeCount);
  // Pass script identity + writing standard so the emitted asset carries
  // scriptVariant/writingStandard (PRD 28.7: no asset without script identity).
  const base = generateCharacterStrokeData(
    entry,
    "JAPANESE_KANJI",
    WRITING_STANDARD,
  );
  return {
    ...base,
    glyph,
    unicodeSequence: `U+${unicodeHex}`,
    languageCode: "ja",
    source: { ...SOURCE },
  };
}

function buildIndexEntry(
  glyph: string,
  unicodeHex: string,
  strokeCount: number,
  characterId: string,
  relPath: string,
): SeedIndexEntry {
  return {
    glyph,
    unicodeSequence: `U+${unicodeHex}`,
    characterId,
    scriptVariant: "JAPANESE_KANJI",
    writingStandard: WRITING_STANDARD,
    strokeCount,
    qualityStatus: "UNVERIFIED",
    path: relPath,
  };
}

/**
 * Generate all 100 Kanji seed assets and write JSON files + index.
 */
export function generateJaSeed(): SeedIndex {
  mkdirSync(OUT_DIR, { recursive: true });

  const characters: SeedIndexEntry[] = [];

  for (const [glyph, unicodeHex, strokeCount] of JA_KANJI_CATALOG) {
    const asset = buildAsset(glyph, unicodeHex, strokeCount);
    const filename = `${unicodeHex.toLowerCase()}.json`;
    const relPath = `kanji/${filename}`;
    const absPath = join(OUT_DIR, filename);

    writeFileSync(absPath, JSON.stringify(asset, null, 2) + "\n", "utf8");

    characters.push(
      buildIndexEntry(glyph, unicodeHex, strokeCount, asset.characterId, relPath),
    );
  }

  const index: SeedIndex = {
    datasetVersion: DATASET_VERSION,
    languageCode: "ja",
    generator: GENERATOR_LABEL,
    counts: {
      japanese: characters.length,
      total: characters.length,
    },
    characters,
  };

  writeFileSync(INDEX_PATH, JSON.stringify(index, null, 2) + "\n", "utf8");

  return index;
}

// ---------------------------------------------------------------------------
// CLI entry point
// ---------------------------------------------------------------------------

const isMain =
  typeof process !== "undefined" &&
  process.argv[1] &&
  resolve(process.argv[1]) === resolve(fileURLToPath(import.meta.url));

if (isMain) {
  const index = generateJaSeed();
  console.log(
    `[seed/ja] generated ${index.counts.total} Kanji seed assets -> ${OUT_DIR}`,
  );
  console.log(`[seed/ja] index -> ${INDEX_PATH}`);
}
