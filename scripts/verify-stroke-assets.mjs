#!/usr/bin/env node
/**
 * Verify stroke assets under apps/api/public/strokes against MANIFEST.json.
 *
 * Checks:
 *  1. Every top-level directory under public/strokes is declared in
 *     MANIFEST.directoryStructure (no undeclared directories).
 *  2. Every declared directory exists.
 *  3. Every .json asset file lives under a declared directory.
 *  4. Per-file schema — two layouts are accepted:
 *     - seed:  {SV}/{uuid}/{datasetVersion}/{checksum}.json
 *       characterId is a uuid, glyph is a required non-empty string.
 *     - bulk:  {SV}/{glyph}/{datasetVersion}/{checksum}.json
 *       characterId equals the glyph-named directory, glyph is optional and
 *       derived from the directory name when absent.
 *     Common invariants for both: non-empty strokes with a centerline/medians
 *     point list, coordinateSystem width/height numbers, strokeCount ===
 *     strokes.length when present, top-level medians (if any) length ===
 *     strokes.length, and — when a `checksum` field is present — it must equal
 *     the canonical sha256 of the payload (document minus checksum/assetPath/
 *     provenance, recursively key-sorted JSON).
 *  5. File's declared scriptVariant matches its parent top-level directory.
 *  6. Glyph is unique within each scriptVariant directory per layout class
 *     (seed vs bulk); the same glyph present in both classes is expected
 *     (seed + expanded bulk coverage) and only WARNs.
 *  7. Duplicate content (same SHA-256 under different paths) -> WARN only.
 *
 * Reports per-variant: seed/bulk files, distinct glyphs, invalid count.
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

/** Recursively sort object keys so serialization is order-independent. */
function canonicalize(value) {
  if (Array.isArray(value)) return value.map(canonicalize);
  if (value !== null && typeof value === 'object') {
    const result = {};
    for (const key of Object.keys(value).sort()) {
      const entry = value[key];
      if (entry !== undefined) result[key] = canonicalize(entry);
    }
    return result;
  }
  return value;
}

/** Content checksum matching packages/stroke-data/src/checksum.ts. */
function computeChecksum(value) {
  const json = JSON.stringify(canonicalize(value)) ?? 'null';
  return `sha256:${createHash('sha256').update(json, 'utf8').digest('hex')}`;
}

/**
 * Validate one asset JSON document against the layout it was found in.
 * @param {Record<string, unknown>} data parsed JSON document
 * @param {string} relPath path relative to strokesRoot (for messages)
 * @param {{ topDir: string, dirName: string, isSeedDir: boolean }} ctx
 *   topDir: scriptVariant directory; dirName: immediate child directory
 *   (uuid for seed assets, glyph for bulk assets).
 * @returns {{ errors: string[], glyph: string|null, scriptVariant: string|null }}
 */
function validateAssetDoc(data, relPath, ctx) {
  const { topDir, dirName, isSeedDir } = ctx;
  const errors = [];

  if (isSeedDir) {
    // Seed layout: UUID directory, UUID characterId, glyph required.
    if (typeof data.characterId !== 'string' || !UUID_RE.test(data.characterId)) {
      errors.push(`${relPath}: characterId must be a uuid string (seed asset)`);
    }
    if (typeof data.glyph !== 'string' || data.glyph.length === 0) {
      errors.push(`${relPath}: glyph must be a non-empty string (seed asset)`);
    }
  } else {
    // Bulk layout: glyph-named directory, characterId === glyph === directory.
    if (typeof data.characterId !== 'string' || data.characterId.length === 0) {
      errors.push(`${relPath}: characterId must be a non-empty string (bulk asset)`);
    } else if (data.characterId !== dirName) {
      errors.push(
        `${relPath}: characterId "${data.characterId}" must match directory "${dirName}"`,
      );
    }
    if (data.glyph !== undefined && data.glyph !== dirName) {
      errors.push(`${relPath}: glyph "${data.glyph}" must match directory "${dirName}"`);
    }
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

  // Content-addressed assets: when a checksum is declared it must match the
  // canonical sha256 of the payload (envelope fields excluded).
  if (data.checksum !== undefined) {
    if (typeof data.checksum !== 'string' || !/^sha256:[0-9a-f]{64}$/i.test(data.checksum)) {
      errors.push(`${relPath}: checksum must be a "sha256:<64 hex>" string`);
    } else {
      const payload = { ...data };
      delete payload.checksum;
      delete payload.assetPath;
      delete payload.provenance;
      if (computeChecksum(payload) !== data.checksum) {
        errors.push(`${relPath}: checksum does not match sha256 of the asset payload`);
      }
    }
  }

  // Glyph used for uniqueness reporting: field when present, else directory name.
  const glyph =
    typeof data.glyph === 'string' && data.glyph.length > 0
      ? data.glyph
      : isSeedDir
        ? null
        : dirName;

  return {
    errors,
    glyph,
    scriptVariant: typeof data.scriptVariant === 'string' ? data.scriptVariant : null,
  };
}

// Walk each declared directory for JSON files.
// HIRAGANA and KATAKANA are reserved but not yet populated (no licensed data yet),
// so empty directories are acceptable for those variants.
const counts = {};
const seedCounts = {};
const bulkCounts = {};
const distinctGlyphs = {};
const invalidCounts = {};
const errors = [];
const warnings = [];
const glyphByClass = {}; // `${variant}::${seed|bulk}` -> Map(glyph -> [relPaths])
const identityByClass = {}; // `${variant}::${seed|bulk}` -> Map(glyph::standard::dataset -> [relPaths])
const shaByDigest = new Map(); // sha256 -> [relPaths]
let totalJson = 0;

for (const dir of declaredDirs) {
  counts[dir] = 0;
  seedCounts[dir] = 0;
  bulkCounts[dir] = 0;
  invalidCounts[dir] = 0;
  glyphByClass[`${dir}::seed`] = new Map();
  glyphByClass[`${dir}::bulk`] = new Map();
  identityByClass[`${dir}::seed`] = new Map();
  identityByClass[`${dir}::bulk`] = new Map();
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

        // {topDir}/{dirName}/... — dirName is the uuid (seed) or glyph (bulk).
        const segments = relPath.split('/');
        const dirName = segments[1];
        if (!dirName || segments.length < 3) {
          errors.push(
            `${relPath}: asset JSON must live in a character directory ({variant}/{characterId|glyph}/{datasetVersion}/...)`,
          );
          invalidCounts[dir] += 1;
          continue;
        }
        const isSeedDir = UUID_RE.test(dirName);
        if (isSeedDir) seedCounts[dir] += 1;
        else bulkCounts[dir] += 1;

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

        const result = validateAssetDoc(data, relPath, { topDir: dir, dirName, isSeedDir });
        if (result.errors.length > 0) {
          errors.push(...result.errors);
          invalidCounts[dir] += 1;
        }

        // Parent top-level directory must match declared scriptVariant.
        const topDir = segments[0];
        if (result.scriptVariant && result.scriptVariant !== topDir) {
          errors.push(
            `${relPath}: scriptVariant "${result.scriptVariant}" does not match directory "${topDir}"`,
          );
          invalidCounts[dir] += 1;
        }

        // Uniqueness is per (glyph, writingStandard, datasetVersion) within the
        // scriptVariant directory and layout class: the same glyph may carry
        // several assets (e.g. GB_standard vs CHINESE_SIMPLIFIED_STANDARD, or
        // hanzi-writer vs KanjiVG datasets) — those are distinct stroke sets,
        // matching the DB's (character_id, writing_standard) uniqueness. Two
        // files claiming the same identity with different content is a real
        // conflict and still FAILs.
        if (result.glyph) {
          const classKey = `${dir}::${isSeedDir ? 'seed' : 'bulk'}`;
          const writingStandard =
            typeof data.writingStandard === 'string' ? data.writingStandard : '';
          const datasetVersion =
            typeof data.datasetVersion === 'string' ? data.datasetVersion : '';
          const identity = `${result.glyph}::${writingStandard}::${datasetVersion}`;

          const seenGlyphs = glyphByClass[classKey];
          if (!seenGlyphs.has(result.glyph)) seenGlyphs.set(result.glyph, []);
          seenGlyphs.get(result.glyph).push(relPath);

          const seenIdentity = identityByClass[classKey];
          const existing = seenIdentity.get(identity);
          if (existing) {
            errors.push(
              `${dir}: duplicate glyph "${result.glyph}" (writingStandard=${writingStandard || '-'}, datasetVersion=${datasetVersion || '-'}) in ${relPath} (also in ${existing.join(', ')})`,
            );
            invalidCounts[dir] += 1;
            existing.push(relPath);
          } else {
            seenIdentity.set(identity, [relPath]);
          }
        }
      }
    }
  }

  // Same glyph in both layouts (seed copy + expanded bulk coverage) is expected.
  for (const [glyph, seedPaths] of glyphByClass[`${dir}::seed`]) {
    const bulkPaths = glyphByClass[`${dir}::bulk`].get(glyph);
    if (bulkPaths) {
      warnings.push(
        `${dir}: glyph "${glyph}" present in seed and bulk layouts (${seedPaths.join(', ')} | ${bulkPaths.join(', ')})`,
      );
    }
  }

  // HIRAGANA/KATAKANA are allowed to be empty (reserved for future licensed data)
  if (counts[dir] === 0 && (dir === 'HIRAGANA' || dir === 'KATAKANA')) {
    console.log(`  note: ${dir} directory is empty (reserved, not yet populated)`);
  }
  distinctGlyphs[dir] =
    glyphByClass[`${dir}::seed`].size + glyphByClass[`${dir}::bulk`].size;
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
    `  ${dir}: files=${counts[dir]} seed=${seedCounts[dir]} bulk=${bulkCounts[dir]} distinctGlyphs=${distinctGlyphs[dir]} invalid=${invalidCounts[dir]}`,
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
