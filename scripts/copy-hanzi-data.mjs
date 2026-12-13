#!/usr/bin/env node
/**
 * Copy hanzi-writer character JSON files for all PUBLISHED glyphs into
 * apps/web/public/hanzi-data/ so the browser can fetch them at runtime
 * without bundling the entire data packages into the Next.js client.
 *
 * ZH glyphs → hanzi-writer-data (Arphic PL)
 * JA glyphs → @k1low/hanzi-writer-data-jp (animCJK-derived)
 *
 * Usage: node scripts/copy-hanzi-data.mjs
 */

import { mkdirSync, existsSync, copyFileSync, readdirSync } from 'node:fs';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
import { execSync } from 'node:child_process';

const __dirname = dirname(fileURLToPath(import.meta.url));
const ROOT = join(__dirname, '..');
const ZH_SRC = join(ROOT, 'node_modules', 'hanzi-writer-data');
const JP_SRC = join(ROOT, 'node_modules', '@k1low', 'hanzi-writer-data-jp');
const OUT_DIR = join(ROOT, 'apps', 'web', 'public', 'hanzi-data');

// Pull published glyphs from the DB.
const glyphs = execSync(
  `docker exec kanjihanzi-postgres psql -U app -d kanjihanzi -t -A -c "SELECT language_code || '|' || glyph FROM characters WHERE status='PUBLISHED' ORDER BY language_code, glyph;"`,
  { encoding: 'utf8' },
)
  .split('\n')
  .map((l) => l.trim())
  .filter(Boolean);

mkdirSync(OUT_DIR, { recursive: true });

let copied = 0;
let missing = 0;
const missingList = [];

for (const row of glyphs) {
  const [lang, glyph] = row.split('|');
  const srcDir = lang === 'ja' ? JP_SRC : ZH_SRC;
  const src = join(srcDir, `${glyph}.json`);
  const dest = join(OUT_DIR, `${glyph}.json`);

  if (existsSync(src)) {
    copyFileSync(src, dest);
    copied += 1;
  } else {
    // Fallback to the other package (shared ideographs).
    const altDir = lang === 'ja' ? ZH_SRC : JP_SRC;
    const alt = join(altDir, `${glyph}.json`);
    if (existsSync(alt)) {
      copyFileSync(alt, dest);
      copied += 1;
    } else {
      missing += 1;
      missingList.push(`${lang}:${glyph}`);
    }
  }
}

console.log(
  `[copy-hanzi-data] copied ${copied}/${glyphs.length} glyphs → ${OUT_DIR}` +
    (missing ? `, missing ${missing}: ${missingList.slice(0, 10).join(' ')}` : ''),
);

// Also write a small index for quick debugging.
readdirSync(OUT_DIR).filter((f) => f.endsWith('.json')).length;
