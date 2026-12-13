/**
 * Seed dataset catalog for the admin import picker (PRD 21.3).
 *
 * Reads the static index shipped with @kanjihanzi/stroke-data and resolves
 * individual asset geometry from the generated seed-assets module, so the
 * browser can offer "import from seed" without a server round-trip.
 */

import jaIndex from "../../../../../../packages/stroke-data/seed/ja/index.json";
import zhIndex from "../../../../../../packages/stroke-data/seed/zh/index.json";
import { SEED_ASSETS } from "./seed-assets";
import type { ImportStrokeDataRequest, ScriptVariant } from "@kanjihanzi/shared";

/** One row in the seed picker list. */
export interface SeedCatalogEntry {
  /** Stable key: "<language>:<index.path>". */
  key: string;
  language: "ja" | "zh";
  glyph: string;
  unicodeSequence: string;
  characterId: string;
  scriptVariant: ScriptVariant;
  writingStandard: string;
  strokeCount: number;
  datasetVersion: string;
  path: string;
}

interface SeedIndexEntry {
  glyph: string;
  unicodeSequence: string;
  characterId: string;
  scriptVariant: string;
  writingStandard: string;
  strokeCount: number;
  path: string;
}

interface SeedIndexFile {
  datasetVersion: string;
  characters: SeedIndexEntry[];
}

const JA = jaIndex as unknown as SeedIndexFile;
const ZH = zhIndex as unknown as SeedIndexFile;

function toEntries(
  language: "ja" | "zh",
  index: SeedIndexFile
): SeedCatalogEntry[] {
  return index.characters.map((entry) => ({
    key: `${language}:${entry.path}`,
    language,
    glyph: entry.glyph,
    unicodeSequence: entry.unicodeSequence,
    characterId: entry.characterId,
    scriptVariant: entry.scriptVariant as ScriptVariant,
    writingStandard: entry.writingStandard,
    strokeCount: entry.strokeCount,
    datasetVersion: index.datasetVersion,
    path: entry.path,
  }));
}

/** All seed assets across languages, Japanese first. */
export const SEED_CATALOG: SeedCatalogEntry[] = [
  ...toEntries("ja", JA),
  ...toEntries("zh", ZH),
];

/** Raw seed asset JSON shape (matches packages/stroke-data seed files). */
export interface SeedAsset {
  characterId: string;
  glyph: string;
  unicodeSequence: string;
  languageCode: string;
  datasetVersion: string;
  coordinateSystem: { width: number; height: number };
  strokeCount: number;
  strokes: ImportStrokeDataRequest["strokes"];
  source: {
    name: string;
    notes?: string;
    license?: string;
  };
}

/**
 * Resolve a seed catalog entry to its full asset geometry.
 * Returns null when the generated map has no matching key (defensive).
 */
export function loadSeedAsset(entry: SeedCatalogEntry): SeedAsset | null {
  const raw = SEED_ASSETS[entry.key];
  if (!raw || typeof raw !== "object") return null;
  return raw as SeedAsset;
}

/**
 * Convert a seed asset into the POST /admin/stroke-data/import payload.
 * Provenance fields come from the seed's embedded source block (PRD 21.2).
 */
export function seedAssetToImportRequest(
  entry: SeedCatalogEntry,
  asset: SeedAsset
): ImportStrokeDataRequest {
  return {
    characterId: entry.characterId,
    scriptVariant: entry.scriptVariant,
    writingStandard: entry.writingStandard,
    datasetVersion: entry.datasetVersion,
    coordinateSystem: asset.coordinateSystem,
    strokeCount: asset.strokeCount,
    strokes: asset.strokes,
    source: {
      name: asset.source.name,
      license: asset.source.license,
      notes: asset.source.notes,
    },
  };
}

/** Filter the catalog by glyph or unicode token (case-insensitive). */
export function searchSeedCatalog(
  query: string
): SeedCatalogEntry[] {
  const q = query.trim().toLowerCase();
  if (!q) return SEED_CATALOG;
  return SEED_CATALOG.filter(
    (entry) =>
      entry.glyph.toLowerCase().includes(q) ||
      entry.unicodeSequence.toLowerCase().includes(q) ||
      entry.characterId.toLowerCase().includes(q)
  );
}
