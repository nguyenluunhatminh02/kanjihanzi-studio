/**
 * One-off fix: rewrite the internal `characterId` of stroke asset JSON files
 * so it equals `characters.id` (PostgreSQL) for the matching
 * glyph + languageCode + scriptVariant.
 *
 * Background: seed generators wrote a deterministic (FNV-based) UUID-shaped
 * id into the asset JSON, while the on-disk path and `character_stroke_sets`
 * rows use the real `characters.id` UUID. The gate review flagged all
 * 71 assets under apps/api/public/strokes as mismatched.
 *
 * What it does:
 *  1. Loads every row from `characters` via Prisma.
 *  2. Walks STROKE_ASSETS_DIR (default: apps/api/public/strokes) for
 *     {SCRIPT_VARIANT}/{uuid}/{datasetVersion}/{checksum}.json assets.
 *  3. Resolves the expected DB id from the asset's own glyph + languageCode
 *     + scriptVariant (cross-checked against the path UUID).
 *  4. Rewrites `characterId` in place only when it differs; every other byte
 *     of the file (formatting, key order) is preserved by a targeted string
 *     replacement of the first `"characterId": "<uuid>"` occurrence.
 *
 * Run (from repo root):
 *   npx tsx scripts/fix-asset-character-ids.ts           # apply
 *   npx tsx scripts/fix-asset-character-ids.ts --dry-run # report only
 *
 * Exit codes: 0 = success (including "nothing to fix"), 1 = failure.
 */
import { readFileSync, readdirSync, writeFileSync, existsSync } from 'node:fs';
import { join, relative, sep } from 'node:path';
import { config as loadDotenv } from 'dotenv';
import { PrismaClient } from '@prisma/client';

// Prisma reads env("DATABASE_URL"); the repo root .env holds the dev URL
// (docker compose maps host 5438 -> container 5432).
loadDotenv({ path: join(__dirname, '..', '.env') });

const repoRoot = join(__dirname, '..');
const assetsRoot =
  process.env.STROKE_ASSETS_DIR || join(repoRoot, 'apps', 'api', 'public', 'strokes');

const dryRun = process.argv.includes('--dry-run');

const UUID_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const CHARACTER_ID_RE = /"characterId"\s*:\s*"([0-9a-f-]{36})"/i;

interface CharacterRow {
  id: string;
  glyph: string;
  languageCode: string;
  scriptVariant: string;
}

interface AssetFile {
  absPath: string;
  relPath: string;
  pathUuid: string;
}

/** Recursively collect depth-4 asset files: {SV}/{uuid}/{dataset}/{file}.json */
function collectAssetFiles(root: string): AssetFile[] {
  const results: AssetFile[] = [];
  const walk = (dir: string, depth: number): void => {
    let entries;
    try {
      entries = readdirSync(dir, { withFileTypes: true });
    } catch {
      return;
    }
    for (const entry of entries) {
      const abs = join(dir, entry.name);
      if (entry.isDirectory()) {
        walk(abs, depth + 1);
      } else if (entry.isFile() && entry.name.endsWith('.json')) {
        const rel = relative(root, abs);
        const parts = rel.split(sep);
        // {SCRIPT_VARIANT}/{uuid}/{datasetVersion}/{checksum}.json
        if (parts.length === 4 && UUID_RE.test(parts[1] ?? '')) {
          results.push({ absPath: abs, relPath: rel, pathUuid: parts[1]! });
        }
      }
    }
  };
  walk(root, 0);
  return results;
}

async function main(): Promise<void> {
  if (!process.env.DATABASE_URL) {
    console.error(
      '[fix-asset-character-ids] DATABASE_URL is not set (checked process.env and repo root .env)',
    );
    process.exitCode = 1;
    return;
  }

  const prisma = new PrismaClient();
  try {
    const rows: CharacterRow[] = await prisma.character.findMany({
      select: { id: true, glyph: true, languageCode: true, scriptVariant: true },
    });

    // glyph|languageCode|scriptVariant -> DB row (unique per schema).
    const byKey = new Map<string, CharacterRow>();
    for (const row of rows) {
      byKey.set(`${row.glyph}|${row.languageCode}|${row.scriptVariant}`, row);
    }
    const byId = new Map(rows.map((row) => [row.id, row]));

    if (!existsSync(assetsRoot)) {
      console.error(`[fix-asset-character-ids] assets root not found: ${assetsRoot}`);
      process.exitCode = 1;
      return;
    }

    const files = collectAssetFiles(assetsRoot);
    let fixed = 0;
    let alreadyOk = 0;
    const skipped: string[] = [];
    const errors: string[] = [];
    const fixedFiles: string[] = [];

    for (const file of files) {
      let raw: string;
      try {
        raw = readFileSync(file.absPath, 'utf8');
      } catch (err) {
        errors.push(`${file.relPath}: read failed: ${(err as Error).message}`);
        continue;
      }

      const match = raw.match(CHARACTER_ID_RE);
      if (!match) {
        skipped.push(`${file.relPath}: no characterId field`);
        continue;
      }
      const currentId = match[1]!;

      let parsed: {
        glyph?: string;
        languageCode?: string;
        scriptVariant?: string;
        characterId?: string;
      };
      try {
        parsed = JSON.parse(raw) as typeof parsed;
      } catch (err) {
        errors.push(`${file.relPath}: invalid JSON: ${(err as Error).message}`);
        continue;
      }

      const { glyph, languageCode, scriptVariant } = parsed;
      if (!glyph || !languageCode || !scriptVariant) {
        skipped.push(`${file.relPath}: missing glyph/languageCode/scriptVariant`);
        continue;
      }

      const key = `${glyph}|${languageCode}|${scriptVariant}`;
      const dbRow = byKey.get(key);
      if (!dbRow) {
        errors.push(`${file.relPath}: no characters row for ${key}`);
        continue;
      }

      // The path segment is the asset key's character UUID (asset_key =
      // {SV}/{characters.id}/{dataset}/{checksum}.json) — it must agree with
      // the row resolved from the glyph identity.
      if (dbRow.id !== file.pathUuid) {
        errors.push(`${file.relPath}: path UUID ${file.pathUuid} != DB id ${dbRow.id} for ${key}`);
        continue;
      }

      if (currentId === dbRow.id) {
        alreadyOk += 1;
        continue;
      }

      const updated = raw.replace(CHARACTER_ID_RE, `"characterId": "${dbRow.id}"`);
      if (updated === raw) {
        errors.push(`${file.relPath}: characterId replacement produced no change`);
        continue;
      }

      if (!dryRun) {
        try {
          writeFileSync(file.absPath, updated, 'utf8');
        } catch (err) {
          errors.push(`${file.relPath}: write failed: ${(err as Error).message}`);
          continue;
        }
      }
      fixed += 1;
      fixedFiles.push(
        `${file.relPath}: ${currentId} -> ${dbRow.id} (${glyph} ${languageCode}/${scriptVariant})`,
      );
    }

    // --- report ----------------------------------------------------------
    console.log(`[fix-asset-character-ids] mode: ${dryRun ? 'dry-run' : 'apply'}`);
    console.log(`[fix-asset-character-ids] assets scanned: ${files.length}`);
    console.log(`[fix-asset-character-ids] characters in DB: ${rows.length}`);
    console.log(`[fix-asset-character-ids] already correct: ${alreadyOk}`);
    console.log(`[fix-asset-character-ids] ${dryRun ? 'would fix' : 'fixed'}: ${fixed}`);
    console.log(`[fix-asset-character-ids] skipped: ${skipped.length}`);
    for (const line of skipped) console.log(`  skip  ${line}`);
    console.log(`[fix-asset-character-ids] errors: ${errors.length}`);
    for (const line of errors) console.log(`  ERROR ${line}`);
    if (fixedFiles.length > 0) {
      console.log(`[fix-asset-character-ids] ${dryRun ? 'pending' : 'rewritten'} files:`);
      for (const line of fixedFiles) console.log(`  ${line}`);
    }

    // Sanity: path-uuid ids must exist in characters table.
    const orphanPathIds = files.filter((f) => !byId.has(f.pathUuid));
    if (orphanPathIds.length > 0) {
      console.error(
        `[fix-asset-character-ids] ${orphanPathIds.length} asset path UUIDs missing from characters table`,
      );
      process.exitCode = 1;
      return;
    }

    if (errors.length > 0) {
      process.exitCode = 1;
      return;
    }

    // --- verification: sample 5 assets ----------------------------------
    const sample = files.slice(0, 5);
    console.log('[fix-asset-character-ids] verification sample (5 assets):');
    let sampleFailures = 0;
    for (const file of sample) {
      const raw = readFileSync(file.absPath, 'utf8');
      const parsed = JSON.parse(raw) as {
        characterId?: string;
        glyph?: string;
        languageCode?: string;
        scriptVariant?: string;
      };
      const key = `${parsed.glyph}|${parsed.languageCode}|${parsed.scriptVariant}`;
      const dbRow = byKey.get(key);
      const ok =
        dbRow !== undefined &&
        parsed.characterId === dbRow.id &&
        parsed.characterId === file.pathUuid;
      if (!ok) sampleFailures += 1;
      console.log(
        `  ${ok ? 'OK  ' : 'FAIL'} ${file.relPath}`,
        `\n       json.characterId=${parsed.characterId}`,
        `\n       path uuid       =${file.pathUuid}`,
        `\n       DB id (${key})=${dbRow?.id ?? '<missing>'}`,
      );
    }
    if (sampleFailures > 0) {
      console.error(
        `[fix-asset-character-ids] verification failed: ${sampleFailures}/5 sample assets mismatched`,
      );
      process.exitCode = 1;
      return;
    }
    console.log('[fix-asset-character-ids] verification sample: 5/5 match DB');
    console.log('[fix-asset-character-ids] done');
  } finally {
    await prisma.$disconnect();
  }
}

main().catch((err: unknown) => {
  console.error('[fix-asset-character-ids] failed:', err);
  process.exitCode = 1;
});
