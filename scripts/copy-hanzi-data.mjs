#!/usr/bin/env node
/**
 * Copy hanzi-writer character JSON files for all PUBLISHED glyphs into
 * apps/web/public/hanzi-data/{scriptVariant}/{glyph}.json so the browser can
 * fetch them at runtime without bundling the entire data packages into the
 * Next.js client.
 *
 * Per-variant directories prevent cross-standard overwrite (F-04): the same
 * glyph under JAPANESE_KANJI and CHINESE_SIMPLIFIED gets two files.
 *
 * Source packages:
 *   ZH glyphs → hanzi-writer-data (Arphic PL)
 *   JA glyphs → @k1low/hanzi-writer-data-jp (animCJK-derived)
 *
 * Usage: node scripts/copy-hanzi-data.mjs
 */

import { mkdirSync, existsSync, copyFileSync, readdirSync, rmSync } from 'node:fs';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
import { execSync } from 'node:child_process';

const __dirname = dirname(fileURLToPath(import.meta.url));
const ROOT = join(__dirname, '..');
const ZH_SRC = join(ROOT, 'node_modules', 'hanzi-writer-data');
const JP_SRC = join(ROOT, 'node_modules', '@k1low', 'hanzi-writer-data-jp');
const OUT_DIR = join(ROOT, 'apps', 'web', 'public', 'hanzi-data');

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

// Pull published glyphs with their scriptVariant from the DB (one row per variant+glyph).
const rows = execSync(
  `docker exec kanjihanzi-postgres psql -U app -d kanjihanzi -t -A -c "SELECT script_variant || '|' || glyph FROM characters WHERE status='PUBLISHED' ORDER BY script_variant, glyph;"`,
  { encoding: 'utf8' },
)
  .split('\n')
  .map((l) => l.trim())
  .filter(Boolean);

// Fresh output so removed glyphs / stale flat files do not linger.
rmSync(OUT_DIR, { recursive: true, force: true });
mkdirSync(OUT_DIR, { recursive: true });

let copied = 0;
let missing = 0;
const missingList = [];
const perVariant = new Map();

for (const row of rows) {
  const sep = row.indexOf('|');
  if (sep <= 0) continue;
  const scriptVariant = row.slice(0, sep);
  const glyph = row.slice(sep + 1);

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
    missing += 1;
    missingList.push(`${scriptVariant}:${glyph}`);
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
