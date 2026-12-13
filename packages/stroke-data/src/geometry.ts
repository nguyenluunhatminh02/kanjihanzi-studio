/**
 * Synthetic centerline generation for seed stroke assets (PRD section 16.8).
 *
 * Geometry is deterministic from (glyph, strokeCount). All points live in
 * the normalized 0..1 space. qualityStatus is always UNVERIFIED and
 * directionVerified is false: these paths are placeholders for pipeline
 * integration, not authoritative writing-direction references.
 */

import type {
  NormalizedPoint,
  ReferenceStroke,
  ScriptVariant,
  StrokeQualityStatus,
} from "@kanjihanzi/shared";
import type { CatalogEntry } from "./catalog";
import type { SeedStrokeAsset } from "./types";
import { mulberry32, strokeSeed } from "./prng";

/** Dataset version stamped on every generated seed asset. */
export const DATASET_VERSION = "seed-2026.01";

/** Coordinate system used by the synthetic generator (PRD example scale). */
export const COORDINATE_SYSTEM = { width: 1000, height: 1000 } as const;

/** Always unverified for synthetic centerlines. */
const QUALITY_STATUS: StrokeQualityStatus = "UNVERIFIED";

const SOURCE = {
  name: "kanjihanzi-studio-synthetic-zh",
  notes:
    "Deterministic synthetic centerlines for seed/pipeline testing. Not a licensed handwriting corpus.",
  license: "UNVERIFIED-SEED",
} as const;

/** Stable deterministic characterId (UUIDv5-like from namespace + key). */
function deterministicCharacterId(namespace: string, key: string): string {
  // Minimal UUID-shaped id: hex of FNV/mix into 32 bytes via repeated hashing.
  // Not a spec-compliant UUIDv5, but stable and valid-shaped for seed imports
  // that only require a unique string key before real characters are seeded.
  const parts: string[] = [];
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
    // version nibble 5 for UUIDv5 look
    `5${hex.slice(13, 16)}`,
    // variant nibble 8..b
    `8${hex.slice(17, 20)}`,
    hex.slice(20, 32),
  ].join("-");
}

/** Round to 4 decimals to keep JSON compact and stable. */
function round(n: number): number {
  return Math.round(n * 10000) / 10000;
}

function point(x: number, y: number): NormalizedPoint {
  return { x: round(Math.min(1, Math.max(0, x))), y: round(Math.min(1, Math.max(0, y))) };
}

/**
 * Sample a quadratic Bezier into a centerline polyline.
 */
function bezierPoints(
  p0: NormalizedPoint,
  p1: NormalizedPoint,
  p2: NormalizedPoint,
  samples: number,
): NormalizedPoint[] {
  const pts: NormalizedPoint[] = [];
  const n = Math.max(2, samples);
  for (let i = 0; i <= n; i += 1) {
    const t = i / n;
    const u = 1 - t;
    const x = u * u * p0.x + 2 * u * t * p1.x + t * t * p2.x;
    const y = u * u * p0.y + 2 * u * t * p1.y + t * t * p2.y;
    pts.push(point(x, y));
  }
  return pts;
}

/**
 * Build one synthetic stroke centerline.
 *
 * Strategy: place strokes in a coarse grid derived from stroke index so
 * characters with many strokes spread across the box; each stroke is a
 * short arc/line whose kind varies deterministically (horizontal, vertical,
 * diagonal, curve) to approximate common CJK stroke directions.
 */
function buildStroke(glyph: string, index: number, strokeCount: number): ReferenceStroke {
  const rand = mulberry32(strokeSeed(glyph, index));
  const cols = Math.ceil(Math.sqrt(strokeCount));
  const rows = Math.ceil(strokeCount / cols);
  const cell = index % cols;
  const row = Math.floor(index / cols);

  // Cell origin with margin so strokes stay inside 0..1
  const margin = 0.08;
  const usable = 1 - 2 * margin;
  const cellW = usable / cols;
  const cellH = usable / Math.max(1, rows);
  const ox = margin + cell * cellW;
  const oy = margin + row * cellH;

  const pad = 0.15;
  const x0 = ox + cellW * pad;
  const y0 = oy + cellH * pad;
  const x1 = ox + cellW * (1 - pad);
  const y1 = oy + cellH * (1 - pad);

  const kind = Math.floor(rand() * 5);
  const jitter = () => (rand() - 0.5) * 0.04;

  let centerline: NormalizedPoint[];

  switch (kind) {
    case 0: {
      // Horizontal (heng-like)
      const y = (y0 + y1) / 2 + jitter();
      centerline = [
        point(x0, y),
        point((x0 + x1) / 2, y + jitter() * 0.5),
        point(x1, y),
      ];
      break;
    }
    case 1: {
      // Vertical (shu-like)
      const x = (x0 + x1) / 2 + jitter();
      centerline = [
        point(x, y0),
        point(x + jitter() * 0.5, (y0 + y1) / 2),
        point(x, y1),
      ];
      break;
    }
    case 2: {
      // Left-falling (pie-like)
      centerline = bezierPoints(
        point(x1, y0),
        point((x0 + x1) / 2, (y0 + y1) / 2),
        point(x0, y1),
        6,
      );
      break;
    }
    case 3: {
      // Right-falling / na-like
      centerline = bezierPoints(
        point(x0, y0),
        point((x0 + x1) / 2, (y0 + y1) / 2 + 0.02),
        point(x1, y1),
        6,
      );
      break;
    }
    default: {
      // Gentle curve / hook-ish
      const midX = (x0 + x1) / 2;
      const midY = (y0 + y1) / 2;
      centerline = bezierPoints(
        point(x0, midY),
        point(midX, y0),
        point(x1, midY + (y1 - y0) * 0.2),
        8,
      );
      break;
    }
  }

  // Ensure at least 3 samples and endpoints match anchors
  if (centerline.length < 3) {
    const a = centerline[0] ?? point(x0, y0);
    const b = centerline[centerline.length - 1] ?? point(x1, y1);
    centerline = [a, point((a.x + b.x) / 2, (a.y + b.y) / 2), b];
  }

  const startAnchor = centerline[0] as NormalizedPoint;
  const endAnchor = centerline[centerline.length - 1] as NormalizedPoint;

  return {
    index,
    centerline,
    startAnchor,
    endAnchor,
    // Synthetic geometry: direction is generated, not human-verified.
    directionVerified: false,
    qualityStatus: QUALITY_STATUS,
  };
}

/** Build a full CharacterStrokeData-compatible seed asset for one glyph. */
export function generateCharacterStrokeData(
  entry: CatalogEntry,
  scriptVariant: ScriptVariant,
  writingStandard: string,
): SeedStrokeAsset {
  const strokeCount = entry.strokeCount;
  const strokes: ReferenceStroke[] = [];
  for (let i = 0; i < strokeCount; i += 1) {
    strokes.push(buildStroke(entry.glyph, i, strokeCount));
  }

  const codePoint = entry.glyph.codePointAt(0);
  const unicodeSequence =
    codePoint !== undefined
      ? `U+${codePoint.toString(16).toUpperCase().padStart(4, "0")}`
      : entry.glyph;

  const characterId = deterministicCharacterId("kanjihanzi:zh:stroke-seed", `${scriptVariant}:${unicodeSequence}`);

  return {
    characterId,
    glyph: entry.glyph,
    unicodeSequence,
    languageCode: "zh",
    scriptVariant,
    writingStandard,
    datasetVersion: DATASET_VERSION,
    coordinateSystem: { ...COORDINATE_SYSTEM },
    strokeCount,
    strokes,
    source: SOURCE,
  };
}
