#!/usr/bin/env tsx
/**
 * Bulk import Jōyō kanji as JAPANESE_KANJI with stroke data.
 *
 * Sources (in priority order):
 *  1. KanjiVG zip — Japanese stroke order, direction verified
 *  2. hanzi-writer-data (node_modules) — fallback only; Chinese order,
 *     stored with directionVerified: false (unverified for Japanese)
 *
 * Combined coverage ≈ 99.7% of the Jōyō list.
 * Idempotent: existing characters/stroke sets are updated in place.
 * Skips only when an existing stroke set already carries the correct
 * writingStandard (JAPANESE_STANDARD); wrong-standard rows are replaced.
 */

import { PrismaClient, ScriptVariant, QualityStatus, ContentStatus } from '@prisma/client';
import { readdir, readFile, writeFile } from 'node:fs/promises';
import { createHash } from 'node:crypto';
import { mkdirSync, existsSync } from 'node:fs';
import { join, resolve } from 'node:path';
import { execFileSync } from 'node:child_process';
import {
  HanziWriterAdapter,
  KanjiVGAdapter,
  normalizeRecord,
  validateSourceRecord,
  validateNormalizedRecord,
  computeChecksum,
} from '../src/index';

const prisma = new PrismaClient();

const DATASET_VERSION_HW = 'hanzi-writer-2.0.1';
const DATASET_VERSION_KV = 'kanjivg-r20260714';
const WRITING_STANDARD = 'JAPANESE_STANDARD';

const HW_SOURCE_META = {
  name: 'hanzi-writer-data',
  sourceUrl: 'https://github.com/chanind/hanzi-writer-data',
  licenseName: 'Arphic Public License (APL)',
  licenseUrl: 'https://github.com/chanind/hanzi-writer-data/blob/master/ARPHICPL.TXT',
  copyrightNotice:
    'Copyright (C) 1999 Arphic Technology Co., Ltd. Stroke data by Make Me A Hanzi.',
  version: DATASET_VERSION_HW,
};

const KV_SOURCE_META = {
  name: 'KanjiVG',
  sourceUrl: 'https://github.com/KanjiVG/kanjivg',
  licenseName: 'CC BY-SA 3.0',
  licenseUrl: 'https://creativecommons.org/licenses/by-sa/3.0/',
  copyrightNotice:
    'Copyright (C) 2009-2011 Ulrich Apel. KanjiVG by Ulrich Apel.',
  version: DATASET_VERSION_KV,
};

async function upsertDatasetSource(
  meta: typeof HW_SOURCE_META,
): Promise<string> {
  const existing = await prisma.datasetSource.findFirst({
    where: { name: meta.name, version: meta.version },
  });
  if (existing) return existing.id;
  const created = await prisma.datasetSource.create({ data: meta });
  return created.id;
}

function glyphToUnicode(glyph: string): string {
  const cp = glyph.codePointAt(0);
  if (cp === undefined) return '';
  return `U+${cp.toString(16).toUpperCase().padStart(4, '0')}`;
}

async function main() {
  console.log('[joyo-import] Starting Jōyō kanji bulk import...');

  // Resolve dataset source ids by name+version (no hardcoded UUIDs)
  const HW_SOURCE_ID = await upsertDatasetSource(HW_SOURCE_META);
  const KV_SOURCE_ID = await upsertDatasetSource(KV_SOURCE_META);
  console.log(`[joyo-import] dataset sources: HW=${HW_SOURCE_ID} KV=${KV_SOURCE_ID}`);

  const repoRoot = resolve(
    process.cwd().includes('packages/stroke-data')
      ? process.cwd().replace(/packages\/stroke-data$/, '')
      : process.cwd(),
  );
  const hwDir = join(repoRoot, 'node_modules/hanzi-writer-data');
  const kvZip = join(repoRoot, 'packages/stroke-data/sources/kanjivg/kanjivg-20260714-all.zip');
  const assetsRoot = join(repoRoot, 'apps/api/public/strokes');
  const joyoListPath = '/tmp/joyo_list.txt';

  if (!existsSync(assetsRoot)) mkdirSync(assetsRoot, { recursive: true });

  // Read Jōyō list
  const joyoText = await readFile(joyoListPath, 'utf-8');
  const joyoChars = joyoText.split('\n').map((c) => c.trim()).filter((c) => c.length === 1);
  console.log(`[joyo-import] Jōyō list: ${joyoChars.length} chars`);

  // Load hanzi-writer available glyphs
  const hwFiles = new Set((await readdir(hwDir)).filter((f) => f.endsWith('.json')).map((f) => f.replace('.json', '')));
  console.log(`[joyo-import] hanzi-writer-data available: ${hwFiles.size}`);

  // Extract KanjiVG file list (lazy: only filenames first)
  console.log('[joyo-import] Reading KanjiVG zip index...');
  const kvList = execFileSync('unzip', ['-Z1', kvZip], { encoding: 'utf-8', maxBuffer: 50 * 1024 * 1024 })
    .split('\n')
    .filter((f) => f.endsWith('.svg') && !f.includes('-Kaisho'))
    .map((f) => {
      const base = f.split('/').pop()!.replace('.svg', '');
      try {
        const cp = parseInt(base, 16);
        if (cp >= 0x4e00 && cp <= 0x9fff) return String.fromCodePoint(cp);
      } catch {}
      return null;
    })
    .filter((c): c is string => c !== null);
  const kvChars = new Set(kvList);
  console.log(`[joyo-import] KanjiVG unique CJK chars: ${kvChars.size}`);

  const hwAdapter = new HanziWriterAdapter();
  const kvAdapter = new KanjiVGAdapter();

  let imported = 0;
  let skipped = 0;
  let failed = 0;
  const errors: string[] = [];
  const BATCH = 200;

  for (let i = 0; i < joyoChars.length; i += BATCH) {
    const batch = joyoChars.slice(i, i + BATCH);

    for (const glyph of batch) {
      try {
        const unicode = glyphToUnicode(glyph);

        // Skip only when an existing stroke set already has the CORRECT
        // writingStandard. Wrong-standard rows (e.g. GB_standard written by
        // an earlier bulk import) must be updated in place, not skipped.
        const existingChar = await prisma.character.findFirst({
          where: {
            languageCode: 'ja',
            scriptVariant: ScriptVariant.JAPANESE_KANJI,
            unicodeSequence: unicode,
          },
        });
        if (existingChar) {
          const correctSS = await prisma.characterStrokeSet.findFirst({
            where: {
              characterId: existingChar.id,
              writingStandard: WRITING_STANDARD,
            },
          });
          if (correctSS) {
            skipped++;
            continue;
          }
        }

        let sourceRecord = null as any;
        let sourceId = KV_SOURCE_ID;
        let datasetVersion = DATASET_VERSION_KV;
        let directionVerified = false;

        // Priority 1: KanjiVG (Japanese stroke order, direction verified)
        if (kvChars.has(glyph)) {
          // KanjiVG zip names use 5-digit lowercase hex (e.g. 04e00.svg)
          const cpHex = glyph.codePointAt(0)!.toString(16).padStart(5, '0');
          const svgPath = `kanji/${cpHex}.svg`;
          try {
            const svgContent = execFileSync('unzip', ['-p', kvZip, svgPath], {
              encoding: 'utf-8',
              maxBuffer: 2 * 1024 * 1024,
            });
            const parseResult = kvAdapter.parse(svgContent);
            if (parseResult.records.length > 0) {
              sourceRecord = parseResult.records[0];
              sourceId = KV_SOURCE_ID;
              datasetVersion = DATASET_VERSION_KV;
              directionVerified = true;
            }
          } catch {
            // SVG missing or parse failed — fall through
          }
        }

        // Priority 2: hanzi-writer-data (Chinese order — unverified for JA)
        if (!sourceRecord && hwFiles.has(glyph)) {
          const raw = JSON.parse(await readFile(join(hwDir, `${glyph}.json`), 'utf-8')) as Record<string, unknown>;
          raw.glyph = glyph;
          raw.unicode = unicode;
          raw.languageCode = 'ja';
          raw.scriptVariant = 'JAPANESE_KANJI';
          raw.characterId = glyph;
          raw.writingStandard = WRITING_STANDARD;
          raw.datasetVersion = DATASET_VERSION_HW;
          const parseResult = hwAdapter.parse(JSON.stringify(raw));
          if (parseResult.records.length > 0) {
            sourceRecord = parseResult.records[0];
            sourceId = HW_SOURCE_ID;
            datasetVersion = DATASET_VERSION_HW;
            directionVerified = false;
          }
        }

        if (!sourceRecord) {
          errors.push(`${glyph}: no stroke data source available`);
          failed++;
          continue;
        }

        // Force JA identity
        sourceRecord.identity.glyph = glyph;
        sourceRecord.identity.unicode = unicode;
        sourceRecord.identity.languageCode = 'ja';
        sourceRecord.identity.scriptVariant = 'JAPANESE_KANJI';
        sourceRecord.identity.characterId = glyph;
        sourceRecord.identity.writingStandard = WRITING_STANDARD;
        sourceRecord.datasetVersion = datasetVersion;

        const sourceIssues = validateSourceRecord(sourceRecord);
        if (sourceIssues.length > 0) {
          errors.push(`${glyph}: source validation: ${sourceIssues.map((x) => x.code).join(',')}`);
          failed++;
          continue;
        }

        const normalized = normalizeRecord(sourceRecord, {
          defaultDatasetVersion: datasetVersion,
          defaultWritingStandard: WRITING_STANDARD,
        });

        const normIssues = validateNormalizedRecord(normalized);
        if (normIssues.length > 0) {
          errors.push(`${glyph}: normalized validation: ${normIssues.map((x) => x.code).join(',')}`);
          failed++;
          continue;
        }

        // Checksum + asset
        const strokesPayload = {
          characterId: glyph,
          scriptVariant: 'JAPANESE_KANJI',
          writingStandard: WRITING_STANDARD,
          datasetVersion,
          coordinateSystem: normalized.coordinateSystem,
          strokeCount: normalized.strokeCount,
          strokes: normalized.strokes,
        };
        const checksum = computeChecksum(strokesPayload);
        const assetKey = `JAPANESE_KANJI/${glyph}/${datasetVersion}/${checksum}.json`;
        const assetPath = join(assetsRoot, assetKey);

        if (!existsSync(assetPath)) {
          mkdirSync(join(assetsRoot, 'JAPANESE_KANJI', glyph, datasetVersion), { recursive: true });
          const provenance =
            sourceId === HW_SOURCE_ID
              ? {
                  name: 'hanzi-writer-data',
                  sourceUrl: 'https://github.com/chanind/hanzi-writer-data',
                  licenseName: 'Arphic Public License (APL)',
                  licenseUrl: 'https://github.com/chanind/hanzi-writer-data/blob/master/ARPHICPL.TXT',
                  copyrightNotice:
                    'Copyright (C) 1999 Arphic Technology Co., Ltd. Stroke data by Make Me A Hanzi.',
                  version: datasetVersion,
                  importedAt: new Date().toISOString(),
                }
              : {
                  name: 'KanjiVG',
                  sourceUrl: 'https://github.com/KanjiVG/kanjivg',
                  licenseName: 'CC BY-SA 3.0',
                  licenseUrl: 'https://creativecommons.org/licenses/by-sa/3.0/',
                  copyrightNotice:
                    'Copyright (C) 2009-2011 Ulrich Apel. KanjiVG by Ulrich Apel.',
                  version: datasetVersion,
                  importedAt: new Date().toISOString(),
                };
          await writeFile(
            assetPath,
            JSON.stringify({ ...strokesPayload, checksum, assetPath, provenance }, null, 2),
            'utf-8',
          );
        }

        // Upsert character
        let characterId: string;
        if (existingChar) {
          characterId = existingChar.id;
          // Update strokeCount if wrong
          if (existingChar.strokeCount !== normalized.strokeCount) {
            await prisma.character.update({
              where: { id: characterId },
              data: { strokeCount: normalized.strokeCount },
            });
          }
        } else {
          const newChar = await prisma.character.create({
            data: {
              glyph,
              unicodeSequence: unicode,
              languageCode: 'ja',
              scriptVariant: ScriptVariant.JAPANESE_KANJI,
              meaningSummary: glyph,
              strokeCount: normalized.strokeCount,
              status: ContentStatus.PUBLISHED,
              vocabulary: [],
            },
          });
          characterId = newChar.id;
        }

        // Upsert stroke set: replace any wrong-standard row for this
        // character; only create when none exists. directionVerified is true
        // only for KanjiVG (Japanese order); hanzi-writer fallback is false.
        const existingSS = await prisma.characterStrokeSet.findFirst({
          where: { characterId },
          orderBy: { createdAt: 'asc' },
        });
        const ssData = {
          sourceId,
          datasetVersion,
          strokeCount: normalized.strokeCount,
          coordinateSystem: normalized.coordinateSystem as any,
          assetKey,
          checksum,
          directionVerified,
          qualityStatus: QualityStatus.VERIFIED,
          strokes: normalized.strokes as any,
        };
        if (existingSS) {
          await prisma.characterStrokeSet.update({
            where: { id: existingSS.id },
            data: { ...ssData, writingStandard: WRITING_STANDARD },
          });
        } else {
          await prisma.characterStrokeSet.create({
            data: { characterId, writingStandard: WRITING_STANDARD, ...ssData },
          });
        }

        imported++;
        if (imported % 200 === 0) {
          console.log(`[joyo-import] Progress: ${imported} imported, ${skipped} skipped, ${failed} failed`);
        }
      } catch (err) {
        errors.push(`${glyph}: ${err instanceof Error ? err.message : String(err)}`);
        failed++;
      }
    }
  }

  console.log(`\n[joyo-import] Complete!`);
  console.log(`  Imported: ${imported}`);
  console.log(`  Skipped (already done): ${skipped}`);
  console.log(`  Failed: ${failed}`);
  if (errors.length > 0) {
    console.log(`\nFirst 15 errors:`);
    errors.slice(0, 15).forEach((e) => console.log(`  - ${e}`));
  }

  // Coverage report
  const coverage = await prisma.character.groupBy({
    by: ['scriptVariant'],
    _count: { id: true },
  });
  console.log('\n[joyo-import] Character counts:');
  coverage.forEach((c) => console.log(`  ${c.scriptVariant}: ${c._count.id}`));

  const jaWithSS = await prisma.character.count({
    where: {
      scriptVariant: ScriptVariant.JAPANESE_KANJI,
      strokeSets: { some: {} },
    },
  });
  const jaTotal = await prisma.character.count({
    where: { scriptVariant: ScriptVariant.JAPANESE_KANJI },
  });
  console.log(`  JA with stroke sets: ${jaWithSS}/${jaTotal}`);

  await prisma.$disconnect();
}

main().catch((err) => {
  console.error('[joyo-import] Fatal:', err);
  process.exit(1);
});
