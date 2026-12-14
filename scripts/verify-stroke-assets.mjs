#!/usr/bin/env node
/**
 * Verify stroke assets under apps/api/public/strokes against MANIFEST.json.
 *
 * Checks:
 *  1. Every top-level directory under public/strokes is declared in
 *     MANIFEST.directoryStructure (no undeclared directories).
 *  2. Every declared directory exists.
 *  3. Every .json asset file lives under a declared directory.
 *  4. Per-file schema: characterId (uuid), glyph (string), non-empty strokes,
 *     coordinateSystem width/height numbers, strokeCount === strokes.length
 *     when present, top-level medians (if any) length === strokes.length,
 *     each stroke has a non-empty centerline (or medians) point list.
 *  5. File's declared scriptVariant matches its parent top-level directory.
 *  6. Glyph is unique within each scriptVariant directory (FAIL on duplicate).
 *  7. Duplicate content (same SHA-256 under different paths) -> WARN only.
 *
 * Reports per-variant: files, distinct glyphs, invalid count.
 * Exits 0 when data is structurally valid (warnings allowed);
 * exits 1 on schema/structure violations or manifest mismatch. No dependencies.
 */
import { readdirSync, readFileSync, statSync, existsSync } from 'node:fs';
import { createHash } from 'node:crypto';
import { join, dirname, resolve, relative, sep } from 'node:path';
import { fileURLToPath } from 'node:url';

const scriptDir = dirname(fileURLToPath(import.meta.url));
const repoRoot = resolve(scriptDir, '..');
const strokesRoot = join(repoRoot, 'apps', 'api', 'public', 'strokes');
const manifestPath = join(strokesRoot, 'MANIFEST.json');

const UUID_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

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

/**
 * Validate one asset JSON document.
 * @returns {{ errors: string[], glyph: string|null, scriptVariant: string|null }}
 */
function validateAssetDoc(data, relPath) {
  const errors = [];

  if (typeof data.characterId !== 'string' || !UUID_RE.test(data.characterId)) {
    errors.push(`${relPath}: characterId must be a uuid string`);
  }
  if (typeof data.glyph !== 'string' || data.glyph.length === 0) {
    errors.push(`${relPath}: glyph must be a non-empty string`);
  }
  if (!Array.isArray(data.strokes) || data.strokes.length === 0) {
    errors.push(`${relPath}: strokes must be a non-empty array`);
  } else {
    if (typeof data.strokeCount === 'number' && data.strokeCount !== data.strokes.length) {
      errors.push(
        `${relPath}: strokeCount (${data.strokeCount}) !== strokes.length (${data.strokes.length})`,
      );
    }
    if (Array.isArray(data.medians) && data.medians.length !== data.strokes.length) {
      errors.push(
        `${relPath}: medians length (${data.medians.length}) !== strokes.length (${data.strokes.length})`,
      );
    }
    data.strokes.forEach((stroke, i) => {
      const pts = stroke?.centerline ?? stroke?.medians;
      if (!Array.isArray(pts) || pts.length === 0) {
        errors.push(`${relPath}: strokes[${i}] missing non-empty centerline/medians`);
      }
    });
  }

  const cs = data.coordinateSystem;
  const width = typeof cs?.width === 'number' ? cs.width : data.width;
  const height = typeof cs?.height === 'number' ? cs.height : data.height;
  if (typeof width !== 'number' || !Number.isFinite(width)) {
    errors.push(`${relPath}: coordinateSystem.width (or width) must be a number`);
  }
  if (typeof height !== 'number' || !Number.isFinite(height)) {
    errors.push(`${relPath}: coordinateSystem.height (or height) must be a number`);
  }

  return {
    errors,
    glyph: typeof data.glyph === 'string' ? data.glyph : null,
    scriptVariant: typeof data.scriptVariant === 'string' ? data.scriptVariant : null,
  };
}

// Walk each declared directory for JSON files.
// HIRAGANA and KATAKANA are reserved but not yet populated (no licensed data yet),
// so empty directories are acceptable for those variants.
const counts = {};
const distinctGlyphs = {};
const invalidCounts = {};
const errors = [];
const warnings = [];
const glyphByVariant = {}; // variant -> Map(glyph -> [relPaths])
const shaByDigest = new Map(); // sha256 -> [relPaths]
let totalJson = 0;

for (const dir of declaredDirs) {
  counts[dir] = 0;
  invalidCounts[dir] = 0;
  glyphByVariant[dir] = new Map();
  const stack = [join(strokesRoot, dir)];
  while (stack.length > 0) {
    const current = stack.pop();
    const entries = readdirSync(current, { withFileTypes: true });
    for (const entry of entries) {
      const full = join(current, entry.name);
      if (entry.isDirectory()) {
        stack.push(full);
      } else if (entry.isFile() && entry.name.endsWith('.json')) {
        const relPath = relative(strokesRoot, full).split(sep).join('/');
        counts[dir] += 1;
        totalJson += 1;

        // Content hash for duplicate detection (WARN only).
        const raw = readFileSync(full);
        const digest = createHash('sha256').update(raw).digest('hex');
        if (!shaByDigest.has(digest)) shaByDigest.set(digest, []);
        shaByDigest.get(digest).push(relPath);

        let data;
        try {
          data = JSON.parse(raw.toString('utf8'));
        } catch (err) {
          errors.push(`invalid JSON: ${relPath} (${err.message})`);
          invalidCounts[dir] += 1;
          continue;
        }

        const result = validateAssetDoc(data, relPath);
        if (result.errors.length > 0) {
          errors.push(...result.errors);
          invalidCounts[dir] += 1;
        }

        // Parent top-level directory must match declared scriptVariant.
        const topDir = relPath.split('/')[0];
        if (result.scriptVariant && result.scriptVariant !== topDir) {
          errors.push(
            `${relPath}: scriptVariant "${result.scriptVariant}" does not match directory "${topDir}"`,
          );
          invalidCounts[dir] += 1;
        }

        // Glyph uniqueness within the scriptVariant directory.
        if (result.glyph) {
          const seen = glyphByVariant[dir];
          const existing = seen.get(result.glyph);
          if (existing) {
            errors.push(
              `${dir}: duplicate glyph "${result.glyph}" in ${relPath} (also in ${existing.join(', ')})`,
            );
            invalidCounts[dir] += 1;
            existing.push(relPath);
          } else {
            seen.set(result.glyph, [relPath]);
          }
        }
      }
    }
  }

  // HIRAGANA/KATAKANA are allowed to be empty (reserved for future licensed data)
  if (counts[dir] === 0 && (dir === 'HIRAGANA' || dir === 'KATAKANA')) {
    console.log(`  note: ${dir} directory is empty (reserved, not yet populated)`);
  }
  distinctGlyphs[dir] = glyphByVariant[dir].size;
}

// Also catch JSON files sitting directly under strokesRoot (not inside any directory).
const rootFiles = readdirSync(strokesRoot, { withFileTypes: true });
for (const entry of rootFiles) {
  if (entry.isFile() && entry.name.endsWith('.json') && entry.name !== 'MANIFEST.json') {
    errors.push(`JSON file not under a declared directory: ${join(strokesRoot, entry.name)}`);
  }
}

// Duplicate content (same SHA-256 under different paths) -> WARN, not fail.
for (const [digest, paths] of shaByDigest) {
  if (paths.length > 1) {
    warnings.push(
      `duplicate content sha256:${digest.slice(0, 12)}… under ${paths.length} paths: ${paths.join(' | ')}`,
    );
  }
}

console.log('verify-stroke-assets: summary (per scriptVariant directory)');
for (const dir of declaredDirs) {
  console.log(
    `  ${dir}: files=${counts[dir]} distinctGlyphs=${distinctGlyphs[dir]} invalid=${invalidCounts[dir]}`,
  );
}
console.log(`  TOTAL: ${totalJson}`);

if (warnings.length > 0) {
  for (const w of warnings) console.warn(`verify-stroke-assets: WARN — ${w}`);
}

if (errors.length > 0) {
  for (const err of errors) console.error(`verify-stroke-assets: FAIL — ${err}`);
  process.exit(1);
}

console.log('verify-stroke-assets: OK');
