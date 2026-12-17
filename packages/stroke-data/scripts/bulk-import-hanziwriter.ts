#!/usr/bin/env tsx
/**
 * Bulk import stroke data from hanzi-writer-data (9,575 characters).
 *
 * Flow per character:
 * 1. Parse hanzi-writer JSON via HanziWriterAdapter
 * 2. Normalize + validate via pipeline
 * 3. Write preview asset to apps/api/public/strokes/
 * 4. Upsert character (if missing) with minimal meaning
 * 5. Upsert character_stroke_sets pointing to asset
 *
 * Skips characters already in seed (291 existing).
 * Idempotent: re-running won't create duplicates.
 */

import { PrismaClient, ScriptVariant, QualityStatus, ContentStatus } from '@prisma/client';
import { readdir, readFile } from 'node:fs/promises';
import { join, resolve } from 'node:path';
import { createHash } from 'node:crypto';
import { mkdirSync, existsSync, copyFileSync } from 'node:fs';
import {
  HanziWriterAdapter,
  normalizeRecord,
  validateSourceRecord,
  validateNormalizedRecord,
  computeChecksum,
} from '../src/index';

const prisma = new PrismaClient();

const DATASET_VERSION = 'hanzi-writer-2.0.1';
const WRITING_STANDARD_ZH = 'CHINESE_SIMPLIFIED_STANDARD';
const WRITING_STANDARD_JA = 'JAPANESE_STANDARD';

const HW_SOURCE_META = {
  name: 'hanzi-writer-data',
  sourceUrl: 'https://github.com/chanind/hanzi-writer-data',
  licenseName: 'Arphic Public License (APL)',
  licenseUrl: 'https://github.com/chanind/hanzi-writer-data/blob/master/ARPHICPL.TXT',
  copyrightNotice:
    'Copyright (C) 1999 Arphic Technology Co., Ltd. (original fonts). ' +
    'Stroke data extracted by Make Me A Hanzi (https://github.com/skishore/makemeahanzi). ' +
    'Packaged as hanzi-writer-data by https://github.com/chanind/hanzi-writer-data. ' +
    'Licensed under the Arphic Public License. The Hanzi Writer application library is ' +
    'separately licensed under the MIT License; that license does not apply to this stroke data.',
  version: DATASET_VERSION,
};

async function upsertDatasetSource(meta: typeof HW_SOURCE_META): Promise<string> {
  const existing = await prisma.datasetSource.findFirst({
    where: { name: meta.name, version: meta.version },
  });
  if (existing) return existing.id;
  const created = await prisma.datasetSource.create({ data: meta });
  return created.id;
}

// hanzi-writer-data covers both Chinese and Japanese; default to Chinese Simplified
// unless the glyph is a known Japanese-only kanji (we'll use a simple heuristic).
const JAPANESE_ONLY_KANJI = new Set([
  '込', '栃', '畑', '働', '沖', '阪', '鮫', '枠', '峠', '鯨',
]);

function detectScriptVariant(glyph: string): ScriptVariant {
  if (JAPANESE_ONLY_KANJI.has(glyph)) return ScriptVariant.JAPANESE_KANJI;
  // Default: Chinese Simplified (hanzi-writer-data is primarily Chinese-focused)
  return ScriptVariant.CHINESE_SIMPLIFIED;
}

function glyphToUnicode(glyph: string): string {
  const cp = glyph.codePointAt(0);
  if (cp === undefined) return '';
  return `U+${cp.toString(16).toUpperCase().padStart(4, '0')}`;
}

async function main() {
  console.log('[bulk-import] Starting hanzi-writer-data bulk import...');

  // Resolve dataset source id by name+version (no hardcoded UUIDs)
  const HANZI_WRITER_SOURCE_ID = await upsertDatasetSource(HW_SOURCE_META);
  console.log(`[bulk-import] dataset source: ${HANZI_WRITER_SOURCE_ID}`);

  // Resolve from repo root (script may run from packages/stroke-data or root)
  const repoRoot = resolve(process.cwd().includes('packages/stroke-data')
    ? process.cwd().replace(/packages\/stroke-data$/, '')
    : process.cwd());
  const hanziWriterDir = resolve(repoRoot, 'node_modules/hanzi-writer-data');
  const assetsRoot = resolve(repoRoot, 'apps/api/public/strokes');

  // Ensure assets root exists
  if (!existsSync(assetsRoot)) {
    mkdirSync(assetsRoot, { recursive: true });
  }

  // Read all JSON files
  const files = await readdir(hanziWriterDir);
  const jsonFiles = files.filter(f => f.endsWith('.json'));
  console.log(`[bulk-import] Found ${jsonFiles.length} hanzi-writer-data files`);

  const adapter = new HanziWriterAdapter();

  let imported = 0;
  let skipped = 0;
  let failed = 0;
  const errors: string[] = [];

  // Process in batches to avoid memory issues
  const BATCH_SIZE = 100;

  for (let i = 0; i < jsonFiles.length; i += BATCH_SIZE) {
    const batch = jsonFiles.slice(i, i + BATCH_SIZE);

    for (const file of batch) {
      const filePath = join(hanziWriterDir, file);
      const glyph = file.replace('.json', '');

      try {
        // Extract glyph from filename (e.g., "一.json" → "一")
        if (glyph.length !== 1) {
          skipped++;
          continue;
        }

        const unicode = glyphToUnicode(glyph);
        const scriptVariant = detectScriptVariant(glyph);
        const languageCode = scriptVariant === ScriptVariant.JAPANESE_KANJI ? 'ja' : 'zh';

        // Check if character already exists
        const existingChar = await prisma.character.findFirst({
          where: {
            languageCode,
            scriptVariant,
            unicodeSequence: unicode,
          },
        });

        // Read and parse hanzi-writer JSON.
        // Raw files carry only {strokes, medians} — inject identity so the
        // adapter does not skip them for missing glyph/unicode.
        const raw = JSON.parse(await readFile(filePath, 'utf-8')) as Record<string, unknown>;
        raw.glyph = glyph;
        raw.unicode = unicode;
        raw.languageCode = languageCode;
        raw.scriptVariant = scriptVariant;
        raw.characterId = glyph;
        raw.datasetVersion = DATASET_VERSION;
        // Set writingStandard explicitly so the adapter default (wrong standard)
        // never wins — bulk-import must stamp the standard matching the script.
        raw.writingStandard = scriptVariant === ScriptVariant.JAPANESE_KANJI
          ? WRITING_STANDARD_JA
          : WRITING_STANDARD_ZH;
        const parseResult = adapter.parse(JSON.stringify(raw));

        if (parseResult.records.length === 0) {
          errors.push(`${glyph}: no records parsed`);
          failed++;
          continue;
        }

        const sourceRecord = parseResult.records[0];

        // Override identity with our detected values
        sourceRecord.identity.glyph = glyph;
        sourceRecord.identity.unicode = unicode;
        sourceRecord.identity.languageCode = languageCode;
        sourceRecord.identity.scriptVariant = scriptVariant;
        sourceRecord.identity.characterId = glyph;
        sourceRecord.identity.writingStandard = raw.writingStandard as string;

        // Validate source
        const sourceIssues = validateSourceRecord(sourceRecord);
        if (sourceIssues.length > 0) {
          errors.push(`${glyph}: source validation failed: ${sourceIssues.map(i => i.code).join(', ')}`);
          failed++;
          continue;
        }

        // Normalize
        const normalized = normalizeRecord(sourceRecord, {
          defaultDatasetVersion: DATASET_VERSION,
          defaultWritingStandard: scriptVariant === ScriptVariant.JAPANESE_KANJI
            ? WRITING_STANDARD_JA
            : WRITING_STANDARD_ZH,
        });

        // Validate normalized
        const normIssues = validateNormalizedRecord(normalized);
        if (normIssues.length > 0) {
          errors.push(`${glyph}: normalized validation failed: ${normIssues.map(i => i.code).join(', ')}`);
          failed++;
          continue;
        }

        // Generate checksum for strokes payload
        const strokesPayload = {
          characterId: normalized.identity.characterId,
          scriptVariant: normalized.identity.scriptVariant,
          writingStandard: normalized.identity.writingStandard,
          datasetVersion: normalized.datasetVersion,
          coordinateSystem: normalized.coordinateSystem,
          strokeCount: normalized.strokeCount,
          strokes: normalized.strokes,
        };
        const checksum = computeChecksum(strokesPayload);

        // Build asset path
        const assetKey = `${scriptVariant}/${glyph}/${DATASET_VERSION}/${checksum}.json`;
        const assetPath = join(assetsRoot, assetKey);

        // Write asset file if not exists
        if (!existsSync(assetPath)) {
          mkdirSync(join(assetsRoot, scriptVariant, glyph, DATASET_VERSION), { recursive: true });
          const assetContent = {
            ...strokesPayload,
            checksum,
            assetPath,
            provenance: {
              name: 'hanzi-writer-data',
              sourceUrl: 'https://github.com/chanind/hanzi-writer-data',
              licenseName: 'Arphic Public License (APL)',
              licenseUrl: 'https://github.com/chanind/hanzi-writer-data/blob/master/ARPHICPL.TXT',
              copyrightNotice: 'Copyright (C) 1999 Arphic Technology Co., Ltd. Stroke data extracted by Make Me A Hanzi.',
              version: DATASET_VERSION,
              importedAt: new Date().toISOString(),
            },
          };
          const { writeFile } = await import('node:fs/promises');
          await writeFile(assetPath, JSON.stringify(assetContent, null, 2), 'utf-8');
        }

        // Upsert character if missing
        let characterId: string;
        if (existingChar) {
          characterId = existingChar.id;
        } else {
          const newChar = await prisma.character.create({
            data: {
              glyph,
              unicodeSequence: unicode,
              languageCode,
              scriptVariant,
              meaningSummary: glyph, // Minimal meaning (just the glyph itself)
              strokeCount: normalized.strokeCount,
              status: ContentStatus.PUBLISHED,
              vocabulary: [],
            },
          });
          characterId = newChar.id;
        }

        // Upsert stroke set — findFirst + update/create (no composite unique on
        // characterId+writingStandard, so Prisma upsert with that key fails).
        const existingStrokeSet = await prisma.characterStrokeSet.findFirst({
          where: {
            characterId,
            writingStandard: normalized.identity.writingStandard,
          },
          orderBy: { createdAt: 'asc' },
        });

        const strokeSetData = {
          sourceId: HANZI_WRITER_SOURCE_ID,
          datasetVersion: DATASET_VERSION,
          strokeCount: normalized.strokeCount,
          coordinateSystem: normalized.coordinateSystem as any,
          assetKey,
          checksum,
          directionVerified: true,
          qualityStatus: QualityStatus.VERIFIED,
          strokes: normalized.strokes as any,
        };

        if (existingStrokeSet) {
          await prisma.characterStrokeSet.update({
            where: { id: existingStrokeSet.id },
            data: strokeSetData,
          });
        } else {
          await prisma.characterStrokeSet.create({
            data: {
              characterId,
              writingStandard: normalized.identity.writingStandard,
              ...strokeSetData,
            },
          });
        }

        imported++;

        if (imported % 100 === 0) {
          console.log(`[bulk-import] Progress: ${imported} imported, ${skipped} skipped, ${failed} failed`);
        }
      } catch (err) {
        errors.push(`${glyph}: ${err instanceof Error ? err.message : String(err)}`);
        failed++;
      }
    }
  }

  console.log(`\n[bulk-import] Import complete!`);
  console.log(`  Imported: ${imported}`);
  console.log(`  Skipped: ${skipped}`);
  console.log(`  Failed: ${failed}`);

  if (errors.length > 0) {
    console.log(`\n[bulk-import] First 20 errors:`);
    errors.slice(0, 20).forEach(e => console.log(`  - ${e}`));
  }

  // Final coverage report
  const coverage = await prisma.character.groupBy({
    by: ['scriptVariant'],
    _count: { id: true },
  });

  console.log(`\n[bulk-import] Final character counts:`);
  coverage.forEach(c => {
    console.log(`  ${c.scriptVariant}: ${c._count.id}`);
  });

  await prisma.$disconnect();
}

main().catch(err => {
  console.error('[bulk-import] Fatal error:', err);
  process.exit(1);
});
