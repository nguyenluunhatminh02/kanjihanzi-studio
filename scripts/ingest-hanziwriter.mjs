#!/usr/bin/env node
/**
 * Ingest hanzi-writer-data into the zh seed directory.
 *
 * Reads per-character JSON from packages/stroke-data/sources/hanziwriter/
 * (already extracted from the npm tarball), converts to the internal
 * CharacterStrokeData shape with normalized 0..1 coordinates, and writes
 * the result to packages/stroke-data/seed/zh/simplified/ (overwriting
 * the synthetic placeholder assets).
 *
 * Then regenerates seed/zh/index.json with updated qualityStatus,
 * datasetVersion, and source metadata.
 *
 * Run from repo root: node scripts/ingest-hanziwriter.mjs
 */

import { readFileSync, writeFileSync, existsSync, readdirSync, mkdirSync } from "node:fs";
import { dirname, join, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import { createHash } from "node:crypto";

const root = resolve(dirname(fileURLToPath(import.meta.url)), "..");
const HW_DIR = join(root, "packages/stroke-data/sources/hanziwriter");
const SEED_ZH_ROOT = join(root, "packages/stroke-data/seed/zh");
const SEED_INDEX_PATH = join(SEED_ZH_ROOT, "index.json");
const SIMPLIFIED_DIR = join(SEED_ZH_ROOT, "simplified");
const TRADITIONAL_DIR = join(SEED_ZH_ROOT, "traditional");

const DATASET_VERSION = "hanziwriter-2.0.1";
const GENERATOR_ID = "hanzi-writer-data@2.0.1";
const GRID = 1024;

const SOURCE = {
  name: "hanzi-writer-data",
  url: "https://github.com/chanind/hanzi-writer-data",
  license: "Arphic Public License (APL)",
  notes:
    "Stroke data extracted from Arphic Technology fonts by the Make Me A Hanzi project. " +
    "Medians are directional centerlines authored in stroke order. " +
    "See packages/stroke-data/sources/hanziwriter/SOURCES.md and NOTICE for full attribution.",
};

/**
 * Stable deterministic characterId — must match the existing seed index
 * so downstream character_stroke_sets rows keep their foreign keys.
 * Replicates the FNV-based UUID-shaped id from packages/stroke-data/src/geometry.ts.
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
    parts.push((h >>> 0).toString(16).padStart(8, "0"));
  }
  const hex = parts.join("");
  return [
    hex.slice(0, 8),
    hex.slice(8, 12),
    `5${hex.slice(13, 16)}`,
    `8${hex.slice(17, 20)}`,
    hex.slice(20, 32),
  ].join("-");
}

function round4(n) {
  return Math.round(n * 10000) / 10000;
}

function clamp01(n) {
  if (!Number.isFinite(n)) return 0;
  return Math.min(1, Math.max(0, n));
}

/**
 * Convert hanzi-writer median points (1024x1024 grid) to normalized 0..1.
 */
function normalizeMedians(medians) {
  return medians.map((median) =>
    median.map(([x, y]) => ({
      x: round4(clamp01(x / GRID)),
      y: round4(clamp01(y / GRID)),
    }))
  );
}

/**
 * Content-addressed checksum matching packages/stroke-data/src/checksum.ts.
 */
function canonicalize(value) {
  if (Array.isArray(value)) return value.map(canonicalize);
  if (value !== null && typeof value === "object") {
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
  const hex = createHash("sha256").update(json, "utf8").digest("hex");
  return `sha256:${hex}`;
}

function unicodeSequenceOf(glyph) {
  const cp = glyph.codePointAt(0);
  return cp !== undefined
    ? `U+${cp.toString(16).toUpperCase().padStart(4, "0")}`
    : glyph;
}

/**
 * Convert a single hanzi-writer JSON file to the internal seed asset shape.
 */
function convertHanziWriter(hwData, glyph, scriptVariant, writingStandard) {
  const medians = normalizeMedians(hwData.medians);
  const strokes = hwData.strokes;

  if (medians.length !== strokes.length) {
    throw new Error(
      `${glyph}: strokes (${strokes.length}) and medians (${medians.length}) count mismatch`
    );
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
      qualityStatus: "REVIEWED",
    };
  });

  const unicodeSequence = unicodeSequenceOf(glyph);
  const characterId = deterministicCharacterId(
    `hanziwriter:${scriptVariant}`,
    unicodeSequence
  );

  const asset = {
    characterId,
    glyph,
    unicodeSequence,
    languageCode: "zh",
    scriptVariant,
    writingStandard,
    datasetVersion: DATASET_VERSION,
    coordinateSystem: { width: 1024, height: 1024 },
    strokeCount: strokeRecords.length,
    strokes: strokeRecords,
    source: { ...SOURCE },
  };

  return { asset, checksum: computeChecksum(asset) };
}

function main() {
  if (!existsSync(HW_DIR)) {
    console.error(`hanzi-writer source dir missing: ${HW_DIR}`);
    process.exit(1);
  }

  // Load existing index to preserve character metadata ordering and identity.
  const existingIndex = JSON.parse(readFileSync(SEED_INDEX_PATH, "utf8"));

  // Map unicodeSequence -> existing entry for identity preservation.
  const existingByUnicode = new Map();
  for (const entry of existingIndex.characters) {
    existingByUnicode.set(entry.unicodeSequence.toUpperCase(), entry);
  }

  // List available hanzi-writer files.
  const hwFiles = readdirSync(HW_DIR).filter(
    (f) => f.endsWith(".json") && f.startsWith("U+")
  );
  console.log(`hanzi-writer source files: ${hwFiles.length}`);

  const newCharacters = [];
  const convertedSimplified = [];
  const convertedTraditional = [];
  const missing = [];
  const failed = [];

  for (const entry of existingIndex.characters) {
    const unicode = entry.unicodeSequence.toUpperCase();
    const hwPath = join(HW_DIR, `${unicode}.json`);

    if (!existsSync(hwPath)) {
      missing.push({ glyph: entry.glyph, unicode });
      // Keep the existing synthetic asset for characters not in hanzi-writer.
      newCharacters.push(entry);
      continue;
    }

    let hwData;
    try {
      hwData = JSON.parse(readFileSync(hwPath, "utf8"));
    } catch (err) {
      failed.push({ glyph: entry.glyph, unicode, error: err.message });
      newCharacters.push(entry);
      continue;
    }

    if (!Array.isArray(hwData.strokes) || !Array.isArray(hwData.medians)) {
      failed.push({
        glyph: entry.glyph,
        unicode,
        error: "missing strokes/medians arrays",
      });
      newCharacters.push(entry);
      continue;
    }

    try {
      const { asset, checksum } = convertHanziWriter(
        hwData,
        entry.glyph,
        entry.scriptVariant,
        entry.writingStandard
      );

      // Use the existing characterId from the seed index so downstream
      // character_stroke_sets foreign keys remain stable.
      asset.characterId = entry.characterId;

      const targetDir =
        entry.scriptVariant === "CHINESE_TRADITIONAL"
          ? TRADITIONAL_DIR
          : SIMPLIFIED_DIR;
      mkdirSync(targetDir, { recursive: true });
      const outPath = join(targetDir, `${unicode}.json`);
      writeFileSync(outPath, JSON.stringify(asset, null, 2) + "\n", "utf8");

      const relPath =
        entry.scriptVariant === "CHINESE_TRADITIONAL"
          ? `traditional/${unicode}.json`
          : `simplified/${unicode}.json`;

      const newIndexEntry = {
        glyph: entry.glyph,
        unicodeSequence: unicode,
        characterId: entry.characterId,
        scriptVariant: entry.scriptVariant,
        writingStandard: entry.writingStandard,
        strokeCount: asset.strokeCount,
        qualityStatus: "REVIEWED",
        path: relPath,
      };

      newCharacters.push(newIndexEntry);

      if (entry.scriptVariant === "CHINESE_TRADITIONAL") {
        convertedTraditional.push(entry.glyph);
      } else {
        convertedSimplified.push(entry.glyph);
      }
    } catch (err) {
      failed.push({ glyph: entry.glyph, unicode, error: err.message });
      newCharacters.push(entry);
    }
  }

  // Count by script variant.
  const simplifiedCount = newCharacters.filter(
    (c) => c.scriptVariant === "CHINESE_SIMPLIFIED"
  ).length;
  const traditionalCount = newCharacters.filter(
    (c) => c.scriptVariant === "CHINESE_TRADITIONAL"
  ).length;

  const newIndex = {
    datasetVersion: DATASET_VERSION,
    languageCode: "zh",
    generator: GENERATOR_ID,
    counts: {
      simplified: simplifiedCount,
      traditional: traditionalCount,
      total: newCharacters.length,
    },
    characters: newCharacters,
  };

  writeFileSync(SEED_INDEX_PATH, JSON.stringify(newIndex, null, 2) + "\n", "utf8");

  console.log(`
Ingest summary:
  converted simplified: ${convertedSimplified.length}
  converted traditional: ${convertedTraditional.length}
  kept synthetic (no hw data): ${missing.length}
  failed: ${failed.length}
  index written: ${SEED_INDEX_PATH}
`);

  if (missing.length > 0) {
    console.log("Characters without hanzi-writer data (kept synthetic):");
    for (const m of missing) console.log(`  ${m.glyph} ${m.unicode}`);
  }
  if (failed.length > 0) {
    console.log("Failed conversions:");
    for (const f of failed) console.log(`  ${f.glyph} ${f.unicode}: ${f.error}`);
    process.exit(1);
  }
}

main();
