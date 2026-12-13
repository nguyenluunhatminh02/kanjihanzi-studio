/**
 * Import real KanjiVG stroke data into the Japanese seed dataset (PRD 21.3).
 *
 * Reads licensed KanjiVG SVGs from sources/kanjivg/kanji/, converts them with
 * the package KanjiVG adapter, and rewrites seed/ja/kanji/*.json in place.
 * Characters missing from KanjiVG keep their synthetic assets (clearly marked).
 *
 * Run: npx tsx packages/stroke-data/scripts/import-kanjivg.ts
 */

import { existsSync, readFileSync, writeFileSync } from "node:fs";
import { join, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import { KanjiVGAdapter } from "../src/import/adapters/kanjivg.adapter";
import { normalizeRecord } from "../src/import";
import { validateSourceRecord, validateNormalizedRecord } from "../src/import/validate";
import type { SeedIndex, SeedIndexEntry, SeedStrokeAsset } from "../src/types";
import type { ReferenceStroke, StrokeQualityStatus } from "@kanjihanzi/shared";

const HERE = resolve(fileURLToPath(import.meta.url), "..");
const PKG_ROOT = resolve(HERE, "..");
const SEED_DIR = join(PKG_ROOT, "seed", "ja");
const KANJIVG_DIR = join(PKG_ROOT, "sources", "kanjivg", "kanji");
const INDEX_PATH = join(SEED_DIR, "index.json");

const DATASET_VERSION = "seed-2026.01";
const WRITING_STANDARD = "JAPANESE_STANDARD";
const SCRIPT_VARIANT = "JAPANESE_KANJI" as const;

const KANJIVG_SOURCE = {
  name: "KanjiVG",
  notes:
    "Stroke paths from KanjiVG by Ulrich Apel (https://kanjivg.tagaini.net/), " +
    "converted via @kanjihanzi/stroke-data KanjiVG adapter. " +
    "Licensed CC BY-SA 3.0 — https://creativecommons.org/licenses/by-sa/3.0/. " +
    "Copyright (C) 2009/2010/2011 Ulrich Apel.",
  license: "CC BY-SA 3.0",
} as const;

const SYNTHETIC_SOURCE = {
  name: "kanjihanzi-studio-synthetic-ja",
  notes:
    "SYNTHETIC PLACEHOLDER (not in KanjiVG): deterministic centerlines for " +
    "pipeline testing. Not a licensed handwriting corpus. " +
    "license=UNVERIFIED-SEED",
  license: "UNVERIFIED-SEED",
} as const;

function round4(n: number): number {
  return Math.round(n * 10000) / 10000;
}

function clamp01(n: number): number {
  return Math.min(1, Math.max(0, round4(n)));
}

function toHexFilename(unicodeSequence: string): string {
  const hex = unicodeSequence.replace(/^U\+/i, "").toLowerCase();
  return `${hex.padStart(5, "0")}.svg`;
}

interface ExistingAsset extends SeedStrokeAsset {
  characterId: string;
  glyph: string;
  unicodeSequence: string;
  languageCode: "ja";
  strokeCount: number;
  strokes: ReferenceStroke[];
  source: { name: string; notes: string; license: string };
}

function loadIndex(): SeedIndex {
  return JSON.parse(readFileSync(INDEX_PATH, "utf8")) as SeedIndex;
}

function loadAsset(relPath: string): ExistingAsset {
  return JSON.parse(readFileSync(join(SEED_DIR, relPath), "utf8")) as ExistingAsset;
}

/**
 * Convert one KanjiVG SVG into a SeedStrokeAsset, preserving identity fields
 * from the existing seed entry (characterId, unicodeSequence, writingStandard).
 */
function convertKanjiVg(
  svgPath: string,
  entry: SeedIndexEntry,
  existing: ExistingAsset,
): SeedStrokeAsset | null {
  const xml = readFileSync(svgPath, "utf8");
  const adapter = new KanjiVGAdapter();
  const parsed = adapter.parse(xml);
  const record = parsed.records[0];
  if (!record) return null;

  const sourceIssues = validateSourceRecord(record);
  if (sourceIssues.length > 0) {
    console.warn(
      `  ! ${entry.glyph}: source validation failed: ${sourceIssues.map((i) => i.code).join(", ")}`,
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
      `  ! ${entry.glyph}: normalized validation failed: ${normIssues.map((i) => i.code).join(", ")}`,
    );
    return null;
  }

  if (normalized.strokes.length !== entry.strokeCount) {
    console.warn(
      `  ! ${entry.glyph}: KanjiVG strokeCount=${normalized.strokes.length} != index=${entry.strokeCount}; keeping synthetic`,
    );
    return null;
  }

  const strokes: ReferenceStroke[] = normalized.strokes.map((s, position) => {
    const centerline = s.centerline.map((p) => ({
      x: clamp01(p.x),
      y: clamp01(p.y),
    }));
    // Ensure at least two points after rounding.
    if (centerline.length < 2) {
      const a = centerline[0] ?? { x: 0.5, y: 0.5 };
      centerline.push({ x: clamp01(a.x + 0.01), y: clamp01(a.y + 0.01) });
    }
    const first = centerline[0]!;
    const last = centerline[centerline.length - 1]!;
    return {
      index: position,
      centerline,
      startAnchor: { ...first },
      endAnchor: { ...last },
      outlinePath: s.outlinePath,
      // KanjiVG path direction is the writing direction.
      directionVerified: true,
      qualityStatus: "REVIEWED" as StrokeQualityStatus,
    };
  });

  return {
    characterId: existing.characterId,
    glyph: entry.glyph,
    unicodeSequence: entry.unicodeSequence,
    languageCode: "ja",
    scriptVariant: SCRIPT_VARIANT,
    writingStandard: WRITING_STANDARD,
    datasetVersion: DATASET_VERSION,
    coordinateSystem: { width: 109, height: 109 },
    strokeCount: strokes.length,
    strokes,
    source: { ...KANJIVG_SOURCE },
  };
}

/** Keep the existing synthetic asset but mark the fallback clearly. */
function markSynthetic(existing: ExistingAsset, entry: SeedIndexEntry): SeedStrokeAsset {
  return {
    ...existing,
    characterId: existing.characterId,
    glyph: entry.glyph,
    unicodeSequence: entry.unicodeSequence,
    languageCode: "ja",
    scriptVariant: SCRIPT_VARIANT,
    writingStandard: WRITING_STANDARD,
    datasetVersion: DATASET_VERSION,
    source: { ...SYNTHETIC_SOURCE },
    strokes: existing.strokes.map((s) => ({
      ...s,
      directionVerified: false,
      qualityStatus: "UNVERIFIED" as StrokeQualityStatus,
    })),
  };
}

function main(): void {
  const index = loadIndex();
  let kanjivgCount = 0;
  let syntheticCount = 0;

  const characters: SeedIndexEntry[] = index.characters.map((entry) => {
    const existing = loadAsset(entry.path);
    const svgName = toHexFilename(entry.unicodeSequence);
    const svgPath = join(KANJIVG_DIR, svgName);

    let asset: SeedStrokeAsset;
    let qualityStatus: StrokeQualityStatus;

    if (existsSync(svgPath)) {
      const converted = convertKanjiVg(svgPath, entry, existing);
      if (converted) {
        asset = converted;
        qualityStatus = "REVIEWED";
        kanjivgCount += 1;
      } else {
        asset = markSynthetic(existing, entry);
        qualityStatus = "UNVERIFIED";
        syntheticCount += 1;
      }
    } else {
      asset = markSynthetic(existing, entry);
      qualityStatus = "UNVERIFIED";
      syntheticCount += 1;
      console.warn(`  ! ${entry.glyph} ${entry.unicodeSequence}: no KanjiVG SVG (${svgName})`);
    }

    writeFileSync(
      join(SEED_DIR, entry.path),
      `${JSON.stringify(asset, null, 2)}\n`,
      "utf8",
    );

    return {
      ...entry,
      strokeCount: asset.strokeCount,
      qualityStatus,
    };
  });

  const nextIndex: SeedIndex = {
    ...index,
    generator:
      "@kanjihanzi/stroke-data seed/ja generator (KanjiVG r20260714 import)",
    characters,
  };
  writeFileSync(INDEX_PATH, `${JSON.stringify(nextIndex, null, 2)}\n`, "utf8");

  console.log(
    `[import-kanjivg] done: ${kanjivgCount} KanjiVG, ${syntheticCount} synthetic fallback`,
  );
}

main();
