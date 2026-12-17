#!/usr/bin/env node
/**
 * Copy hanzi-writer character JSON files for all practiceable glyphs into
 * apps/web/public/hanzi-data/{scriptVariant}/{glyph}.json so the browser can
 * fetch them at runtime without bundling the entire data packages into the
 * Next.js client.
 *
 * Per-variant directories prevent cross-standard overwrite (F-04): the same
 * glyph under JAPANESE_KANJI and CHINESE_SIMPLIFIED gets two files.
 *
 * Glyph source (in order):
 *   1. Stroke assets under apps/api/public/strokes/{scriptVariant}/{glyph}/
 *      (the practiceable set from bulk-import — ~12k glyphs)
 *   2. Fallback: PUBLISHED rows in the characters table
 *
 * Source packages:
 *   ZH glyphs → hanzi-writer-data (Arphic PL)
 *   JA glyphs → @k1low/hanzi-writer-data-jp (animCJK-derived)
 *
 * Usage: node scripts/copy-hanzi-data.mjs
 */

import { mkdirSync, existsSync, copyFileSync, readdirSync, rmSync, statSync, readFileSync, writeFileSync } from 'node:fs';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
import { execSync } from 'node:child_process';

const __dirname = dirname(fileURLToPath(import.meta.url));
const ROOT = join(__dirname, '..');
const ZH_SRC = join(ROOT, 'node_modules', 'hanzi-writer-data');
const JP_SRC = join(ROOT, 'node_modules', '@k1low', 'hanzi-writer-data-jp');
const OUT_DIR = join(ROOT, 'apps', 'web', 'public', 'hanzi-data');
const STROKES_ROOT = join(ROOT, 'apps', 'api', 'public', 'strokes');

/** Primary package for a script variant; falls back to the other for shared ideographs. */
function primarySrc(scriptVariant) {
  return scriptVariant.startsWith('JAPANESE') ||
    scriptVariant === 'HIRAGANA' ||
    scriptVariant === 'KATAKANA'
    ? JP_SRC
    : ZH_SRC;
}

function secondarySrc(scriptVariant) {
  return primarySrc(scriptVariant) === JP_SRC ? ZH_SRC : JP_SRC;
}

const UUID_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

/**
 * Flip an SVG path's y coordinates from Y-down to Y-up by height.
 * Handles absolute/relative commands; arc sweep flags invert under y-mirror.
 */
function flipPathY(d, height) {
  const tokens = d.match(/[a-zA-Z]|-?(?:\d*\.\d+|\d+\.?)(?:[eE][-+]?\d+)?/g);
  if (!tokens) return d;
  const argCount = {
    M: 2, L: 2, H: 1, V: 1, C: 6, S: 4, Q: 4, T: 2, A: 7, Z: 0,
    m: 2, l: 2, h: 1, v: 1, c: 6, s: 4, q: 4, t: 2, a: 7, z: 0,
  };
  const out = [];
  let i = 0;
  let cmd = null;
  while (i < tokens.length) {
    if (/^[a-zA-Z]$/.test(tokens[i])) {
      cmd = tokens[i];
      out.push(cmd);
      i += 1;
      continue;
    }
    if (!cmd) {
      i += 1;
      continue;
    }
    const n = argCount[cmd];
    if (n === undefined) {
      i += 1;
      continue;
    }
    const args = tokens.slice(i, i + n);
    i += n;
    if (args.length < n) break;
    const rel = cmd === cmd.toLowerCase();
    const up = cmd.toUpperCase();
    const nums = args.map(Number);
    if (up === 'A') {
      // rx ry rot large sweep dx dy — mirror y, invert sweep
      if (rel) nums[6] = -nums[6];
      else nums[6] = height - nums[6];
      nums[4] = nums[4] ? 0 : 1;
      out.push(nums.join(' '));
    } else if (up === 'H' || up === 'Z') {
      out.push(nums.join(' '));
    } else if (up === 'V') {
      nums[0] = rel ? -nums[0] : height - nums[0];
      out.push(nums.join(' '));
    } else {
      for (let k = 0; k + 1 < nums.length; k += 2) {
        if (rel) nums[k + 1] = -nums[k + 1];
        else nums[k + 1] = height - nums[k + 1];
      }
      out.push(nums.join(' '));
    }
  }
  return out.join(' ');
}

/**
 * Convert an internal stroke asset (normalized centerlines + Y-down outline)
 * into a hanzi-writer CharacterJson ({strokes, medians}) in Y-up space so the
 * browser animation can play glyphs missing from the npm data packages.
 */
function characterJsonFromStrokeAsset(assetPath) {
  let doc;
  try {
    doc = JSON.parse(readFileSync(assetPath, 'utf8'));
  } catch {
    return null;
  }
  if (!doc || !Array.isArray(doc.strokes) || !doc.coordinateSystem) return null;
  const { width, height } = doc.coordinateSystem;
  const strokes = [];
  const medians = [];
  for (const s of doc.strokes) {
    if (!s || !Array.isArray(s.centerline) || s.centerline.length < 2) continue;
    if (typeof s.outlinePath !== 'string' || s.outlinePath.trim() === '') continue;
    medians.push(s.centerline.map((p) => [p.x * width, height - p.y * height]));
    strokes.push(flipPathY(s.outlinePath, height));
  }
  if (strokes.length === 0) return null;
  return { strokes, medians };
}

/** Find first .json under a directory (recursive, shallow). */
function firstJsonFile(dir) {
  try {
    for (const child of readdirSync(dir)) {
      const childPath = join(dir, child);
      let st;
      try {
        st = statSync(childPath);
      } catch {
        continue;
      }
      if (st.isFile() && child.endsWith('.json')) return childPath;
      if (st.isDirectory()) {
        const found = firstJsonFile(childPath);
        if (found) return found;
      }
    }
  } catch {
    // ignore
  }
  return null;
}

/**
 * Collect practiceable glyphs from stroke-asset directories:
 *   apps/api/public/strokes/{scriptVariant}/{glyph|uuid}/...
 * UUID-named dirs (legacy layout) carry the real glyph inside the asset JSON.
 * Returns Map<scriptVariant, string[]>.
 */
function glyphsFromStrokeAssets() {
  const byVariant = new Map();
  if (!existsSync(STROKES_ROOT)) return byVariant;

  for (const entry of readdirSync(STROKES_ROOT)) {
    const variantDir = join(STROKES_ROOT, entry);
    if (!statSync(variantDir).isDirectory()) continue;

    const glyphs = new Set();
    for (const name of readdirSync(variantDir)) {
      const dirPath = join(variantDir, name);
      if (!statSync(dirPath).isDirectory()) continue;

      let glyph = name;
      if (UUID_RE.test(name)) {
        // Legacy UUID layout: read glyph from the asset JSON.
        const jsonPath = firstJsonFile(dirPath);
        if (!jsonPath) continue; // empty leftover dir
        try {
          const doc = JSON.parse(readFileSync(jsonPath, 'utf8'));
          if (typeof doc.glyph === 'string' && doc.glyph) glyph = doc.glyph;
          else continue;
        } catch {
          continue;
        }
      } else {
        // Glyph-named layout: require at least one asset file.
        const jsonPath = firstJsonFile(dirPath);
        if (!jsonPath) continue;
      }
      glyphs.add(glyph);
    }
    if (glyphs.size > 0) byVariant.set(entry, [...glyphs].sort());
  }
  return byVariant;
}

/**
 * Fallback: PUBLISHED glyphs from the characters table.
 * Returns Map<scriptVariant, string[]>.
 */
function glyphsFromDatabase() {
  const byVariant = new Map();
  let rows;
  try {
    rows = execSync(
      `docker exec kanjihanzi-postgres psql -U app -d kanjihanzi -t -A -c "SELECT script_variant || '|' || glyph FROM characters WHERE status='PUBLISHED' ORDER BY script_variant, glyph;"`,
      { encoding: 'utf8' },
    )
      .split('\n')
      .map((l) => l.trim())
      .filter(Boolean);
  } catch {
    return byVariant;
  }

  for (const row of rows) {
    const sep = row.indexOf('|');
    if (sep <= 0) continue;
    const scriptVariant = row.slice(0, sep);
    const glyph = row.slice(sep + 1);
    if (!byVariant.has(scriptVariant)) byVariant.set(scriptVariant, []);
    byVariant.get(scriptVariant).push(glyph);
  }
  return byVariant;
}

// Prefer stroke assets (full practiceable set); fall back to DB PUBLISHED rows.
let glyphsByVariant = glyphsFromStrokeAssets();
let sourceLabel = 'stroke assets';
if (glyphsByVariant.size === 0) {
  glyphsByVariant = glyphsFromDatabase();
  sourceLabel = 'DB PUBLISHED characters';
}

// Flatten to { scriptVariant, glyph } pairs.
const rows = [];
for (const [scriptVariant, glyphs] of glyphsByVariant) {
  for (const glyph of glyphs) rows.push({ scriptVariant, glyph });
}

if (rows.length === 0) {
  console.error(
    '[copy-hanzi-data] no glyphs found — stroke assets missing and DB has no PUBLISHED characters. Aborting (nothing wiped).',
  );
  process.exit(1);
}

console.log(`[copy-hanzi-data] source: ${sourceLabel} (${rows.length} glyphs)`);

// Fresh output so removed glyphs / stale flat files do not linger.
rmSync(OUT_DIR, { recursive: true, force: true });
mkdirSync(OUT_DIR, { recursive: true });

let copied = 0;
let missing = 0;
const missingList = [];
const perVariant = new Map();

for (const { scriptVariant, glyph } of rows) {
  const destDir = join(OUT_DIR, scriptVariant);
  mkdirSync(destDir, { recursive: true });
  const dest = join(destDir, `${glyph}.json`);

  const src = join(primarySrc(scriptVariant), `${glyph}.json`);
  const alt = join(secondarySrc(scriptVariant), `${glyph}.json`);

  const stats = perVariant.get(scriptVariant) ?? { total: 0, copied: 0 };
  stats.total += 1;

  if (existsSync(src)) {
    copyFileSync(src, dest);
    copied += 1;
    stats.copied += 1;
  } else if (existsSync(alt)) {
    // Fallback to the other package (shared ideographs only).
    copyFileSync(alt, dest);
    copied += 1;
    stats.copied += 1;
  } else {
    // Last resort: convert the internal stroke asset (KanjiVG / bulk-import)
    // into hanzi-writer CharacterJson so the animation can still play.
    const assetPath = firstJsonFile(join(STROKES_ROOT, scriptVariant, glyph));
    const converted = assetPath ? characterJsonFromStrokeAsset(assetPath) : null;
    if (converted) {
      writeFileSync(dest, JSON.stringify(converted), 'utf8');
      copied += 1;
      stats.copied += 1;
    } else {
      missing += 1;
      if (missingList.length < 50) missingList.push(`${scriptVariant}:${glyph}`);
    }
  }
  perVariant.set(scriptVariant, stats);
}

console.log(
  `[copy-hanzi-data] copied ${copied}/${rows.length} glyphs → ${OUT_DIR}/{scriptVariant}/` +
    (missing ? `, missing ${missing}: ${missingList.slice(0, 10).join(' ')}` : ''),
);

for (const [variant, s] of perVariant) {
  console.log(`  ${variant}: ${s.copied}/${s.total}`);
}

// Debug count of emitted files.
const emitted = readdirSync(OUT_DIR).reduce((acc, entry) => {
  try {
    return acc + readdirSync(join(OUT_DIR, entry)).filter((f) => f.endsWith('.json')).length;
  } catch {
    return acc;
  }
}, 0);
console.log(`[copy-hanzi-data] ${emitted} file(s) on disk`);
