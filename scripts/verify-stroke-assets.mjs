#!/usr/bin/env node
/**
 * Verify stroke assets under apps/api/public/strokes against MANIFEST.json.
 *
 * Checks:
 *  1. Every top-level directory under public/strokes is declared in
 *     MANIFEST.directoryStructure (no undeclared directories).
 *  2. Every declared directory exists.
 *  3. Every .json asset file lives under a declared directory.
 *  4. Prints per-directory (scriptVariant) JSON counts.
 *
 * Exits 1 with a clear message on any mismatch. No dependencies.
 */
import { readdirSync, readFileSync, statSync, existsSync } from 'node:fs';
import { join, dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const scriptDir = dirname(fileURLToPath(import.meta.url));
const repoRoot = resolve(scriptDir, '..');
const strokesRoot = join(repoRoot, 'apps', 'api', 'public', 'strokes');
const manifestPath = join(strokesRoot, 'MANIFEST.json');

function fail(message) {
  console.error(`verify-stroke-assets: FAIL — ${message}`);
  process.exit(1);
}

if (!existsSync(strokesRoot)) fail(`stroke assets root not found: ${strokesRoot}`);
if (!existsSync(manifestPath)) fail(`MANIFEST.json not found: ${manifestPath}`);

let manifest;
try {
  manifest = JSON.parse(readFileSync(manifestPath, 'utf8'));
} catch (err) {
  fail(`MANIFEST.json is not valid JSON: ${err.message}`);
}

const declaredDirs = Object.keys(manifest.directoryStructure ?? {});
if (declaredDirs.length === 0) fail('MANIFEST.directoryStructure declares no directories');

// Actual top-level entries (directories only, ignore files like LICENSE/NOTICE/MANIFEST.json).
const actualDirs = readdirSync(strokesRoot).filter((name) => {
  try {
    return statSync(join(strokesRoot, name)).isDirectory();
  } catch {
    return false;
  }
});

const undeclared = actualDirs.filter((dir) => !declaredDirs.includes(dir));
const missing = declaredDirs.filter((dir) => !actualDirs.includes(dir));

if (undeclared.length > 0) {
  fail(
    `undeclared directories under public/strokes (add them to MANIFEST.directoryStructure): ${undeclared.join(', ')}`,
  );
}
if (missing.length > 0) {
  fail(`declared directories missing from public/strokes: ${missing.join(', ')}`);
}

// Walk each declared directory for JSON files.
// HIRAGANA and KATAKANA are reserved but not yet populated (no licensed data yet),
// so empty directories are acceptable for those variants.
const counts = {};
const errors = [];
let totalJson = 0;

for (const dir of declaredDirs) {
  counts[dir] = 0;
  const stack = [join(strokesRoot, dir)];
  while (stack.length > 0) {
    const current = stack.pop();
    const entries = readdirSync(current, { withFileTypes: true });
    for (const entry of entries) {
      const full = join(current, entry.name);
      if (entry.isDirectory()) {
        stack.push(full);
      } else if (entry.isFile() && entry.name.endsWith('.json')) {
        // JSON files must live under a declared directory — already guaranteed by walk root.
        try {
          JSON.parse(readFileSync(full, 'utf8'));
        } catch (err) {
          errors.push(`invalid JSON: ${full} (${err.message})`);
        }
        counts[dir] += 1;
        totalJson += 1;
      }
    }
  }

  // HIRAGANA/KATAKANA are allowed to be empty (reserved for future licensed data)
  if (counts[dir] === 0 && (dir === 'HIRAGANA' || dir === 'KATAKANA')) {
    console.log(`  note: ${dir} directory is empty (reserved, not yet populated)`);
  }
}

// Also catch JSON files sitting directly under strokesRoot (not inside any directory).
const rootFiles = readdirSync(strokesRoot, { withFileTypes: true });
for (const entry of rootFiles) {
  if (entry.isFile() && entry.name.endsWith('.json') && entry.name !== 'MANIFEST.json') {
    errors.push(`JSON file not under a declared directory: ${join(strokesRoot, entry.name)}`);
  }
}

console.log('verify-stroke-assets: summary (JSON files per scriptVariant directory)');
for (const dir of declaredDirs) {
  console.log(`  ${dir}: ${counts[dir]}`);
}
console.log(`  TOTAL: ${totalJson}`);

if (errors.length > 0) {
  for (const err of errors) console.error(`verify-stroke-assets: FAIL — ${err}`);
  process.exit(1);
}

console.log('verify-stroke-assets: OK');
