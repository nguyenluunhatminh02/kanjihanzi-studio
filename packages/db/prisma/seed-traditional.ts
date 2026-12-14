/**
 * Seed CHINESE_TRADITIONAL Character + CharacterStrokeSet rows for the
 * licensed traditional glyphs listed in packages/stroke-data/seed/zh/index.json.
 *
 * F-05 (deep code review): the 10 traditional hanzi-writer assets exist on
 * disk but had no Character rows, so resolvePublishedGlyphs never returned
 * them as practiceable. This helper is idempotent and reusable.
 *
 * Readings policy: only copy simplified readings/meanings when the traditional
 * glyph is the same character (identical meaning applies). Asset files carry
 * no reading metadata — do not invent readings; leave null when no mapping.
 */
import {
  PrismaClient,
  ScriptVariant,
  ReadingType,
  QualityStatus,
  ContentStatus,
  Prisma,
} from '@prisma/client';
import { createHash } from 'node:crypto';
import { existsSync, readFileSync } from 'node:fs';
import { join, resolve } from 'node:path';
import { zhSeedCharacters } from '../../stroke-data/seed/zh/characters';

interface ZhIndexEntry {
  glyph: string;
  unicodeSequence: string;
  characterId: string;
  scriptVariant: string;
  writingStandard: string;
  strokeCount: number;
  qualityStatus: string;
  path: string;
}

interface ZhIndexFile {
  datasetVersion: string;
  languageCode: string;
  characters: ZhIndexEntry[];
}

/**
 * Traditional -> simplified mapping for the 10 licensed traditional glyphs.
 * Only characters whose meaning is identical to the simplified form are listed.
 * (All 10 current assets qualify; extend only when meaning truly matches.)
 */
const TRADITIONAL_TO_SIMPLIFIED: Record<string, string> = {
  國: '国',
  學: '学',
  體: '体',
  們: '们',
  來: '来',
  書: '书',
  車: '车',
  門: '门',
  風: '风',
  雲: '云',
};

function repoRootFromSeed(): string {
  // packages/db/prisma/seed-traditional.ts -> repo root
  return resolve(__dirname, '..', '..', '..');
}

function contentChecksum(filePath: string): string {
  const buf = readFileSync(filePath);
  return `sha256:${createHash('sha256').update(buf).digest('hex')}`;
}

function loadZhIndex(): ZhIndexFile {
  const indexPath = join(repoRootFromSeed(), 'packages', 'stroke-data', 'seed', 'zh', 'index.json');
  return JSON.parse(readFileSync(indexPath, 'utf8')) as ZhIndexFile;
}

function inspectTraditionalAsset(filePath: string): {
  license: string;
  qualityStatus: string;
  datasetVersion: string;
  strokeCount: number;
  coordinateSystem: Record<string, number>;
  directionVerified: boolean;
} {
  const data = JSON.parse(readFileSync(filePath, 'utf8')) as {
    source?: { license?: string };
    strokes?: Array<{ qualityStatus?: string; directionVerified?: boolean }>;
    datasetVersion?: string;
    strokeCount?: number;
    coordinateSystem?: Record<string, number>;
  };
  const firstStroke = data.strokes?.[0];
  return {
    license: data.source?.license ?? '',
    qualityStatus: firstStroke?.qualityStatus ?? 'UNVERIFIED',
    datasetVersion: data.datasetVersion ?? 'hanziwriter-2.0.1',
    strokeCount: data.strokeCount ?? 0,
    coordinateSystem: data.coordinateSystem ?? { width: 1000, height: 1000 },
    directionVerified: firstStroke?.directionVerified ?? false,
  };
}

/**
 * Seed the 10 CHINESE_TRADITIONAL characters + VERIFIED stroke sets.
 * Returns the number of traditional characters ensured.
 */
export async function seedTraditionalChineseCharacters(
  client: PrismaClient,
  hanziWriterSourceId: string,
): Promise<number> {
  const index = loadZhIndex();
  const traditionalEntries = index.characters.filter(
    (c) => c.scriptVariant === 'CHINESE_TRADITIONAL',
  );
  if (traditionalEntries.length === 0) {
    console.log('[seed] traditional: no CHINESE_TRADITIONAL entries in zh/index.json');
    return 0;
  }

  let ensured = 0;
  for (const entry of traditionalEntries) {
    const simplifiedGlyph = TRADITIONAL_TO_SIMPLIFIED[entry.glyph];
    const simplified = simplifiedGlyph
      ? zhSeedCharacters.find((c) => c.glyph === simplifiedGlyph)
      : undefined;

    // Identical-meaning simplified counterpart => reuse its readings/meanings.
    // Otherwise seed with null readings (asset files carry no reading data).
    const readings = simplified
      ? simplified.readings.map((r) => ({
          type: r.type as ReadingType,
          reading: r.reading,
          sortOrder: r.sortOrder,
        }))
      : [];
    const meanings = simplified
      ? simplified.meanings.map((m, i) => ({ meaning: m, language: 'en', sortOrder: i }))
      : [];

    const existing = await client.character.findFirst({
      where: {
        languageCode: 'zh',
        scriptVariant: ScriptVariant.CHINESE_TRADITIONAL,
        unicodeSequence: entry.unicodeSequence,
      },
      include: { readings: true, meanings: true, strokeSets: true },
    });

    let characterId: string;
    if (existing) {
      const updated = await client.character.update({
        where: { id: existing.id },
        data: {
          glyph: entry.glyph,
          meaningSummary: simplified?.meaningSummary ?? entry.glyph,
          strokeCount: entry.strokeCount,
          status: ContentStatus.PUBLISHED,
          vocabulary: [] as unknown as Prisma.InputJsonValue,
        },
      });
      characterId = updated.id;
      await client.characterReading.deleteMany({ where: { characterId } });
      await client.characterMeaning.deleteMany({ where: { characterId } });
      for (const r of readings) {
        await client.characterReading.create({
          data: { characterId, readingType: r.type, reading: r.reading, sortOrder: r.sortOrder },
        });
      }
      for (const m of meanings) {
        await client.characterMeaning.create({
          data: { characterId, meaning: m.meaning, language: m.language, sortOrder: m.sortOrder },
        });
      }
    } else {
      const created = await client.character.create({
        data: {
          glyph: entry.glyph,
          unicodeSequence: entry.unicodeSequence,
          languageCode: 'zh',
          scriptVariant: ScriptVariant.CHINESE_TRADITIONAL,
          meaningSummary: simplified?.meaningSummary ?? entry.glyph,
          strokeCount: entry.strokeCount,
          status: ContentStatus.PUBLISHED,
          vocabulary: [],
          readings: {
            create: readings.map((r) => ({
              readingType: r.type,
              reading: r.reading,
              sortOrder: r.sortOrder,
            })),
          },
          meanings: {
            create: meanings.map((m, i) => ({
              meaning: m.meaning,
              language: m.language,
              sortOrder: i,
            })),
          },
        },
      });
      characterId = created.id;
    }

    // Stroke set from the licensed traditional asset file.
    const assetPath = join(
      repoRootFromSeed(),
      'packages',
      'stroke-data',
      'seed',
      'zh',
      entry.path,
    );
    if (!existsSync(assetPath)) {
      console.warn(`[seed] traditional asset missing: ${assetPath} (${entry.glyph})`);
      continue;
    }
    const meta = inspectTraditionalAsset(assetPath);
    const ingested =
      meta.license === 'Arphic Public License (APL)' && meta.qualityStatus === 'REVIEWED';
    const checksum = contentChecksum(assetPath);
    const datasetVersion = meta.datasetVersion;
    const strokeCount = meta.strokeCount || entry.strokeCount;
    const qualityStatus = ingested ? QualityStatus.VERIFIED : QualityStatus.UNVERIFIED;
    const assetKey = `CHINESE_TRADITIONAL/${characterId}/${datasetVersion}/${checksum}.json`;

    const existingSet = await client.characterStrokeSet.findFirst({
      where: { characterId, writingStandard: entry.writingStandard },
      orderBy: { createdAt: 'asc' },
    });
    if (existingSet) {
      await client.characterStrokeSet.update({
        where: { id: existingSet.id },
        data: {
          sourceId: hanziWriterSourceId,
          datasetVersion,
          strokeCount,
          coordinateSystem: meta.coordinateSystem,
          assetKey,
          checksum,
          directionVerified: meta.directionVerified,
          qualityStatus,
        },
      });
    } else {
      await client.characterStrokeSet.create({
        data: {
          characterId,
          sourceId: hanziWriterSourceId,
          writingStandard: entry.writingStandard,
          datasetVersion,
          strokeCount,
          coordinateSystem: meta.coordinateSystem,
          assetKey,
          checksum,
          directionVerified: meta.directionVerified,
          qualityStatus,
        },
      });
    }

    // Copy asset into the API static stroke dir under the assetKey layout.
    const assetsRoot =
      process.env.STROKE_ASSETS_DIR ||
      join(repoRootFromSeed(), 'apps', 'api', 'public', 'strokes');
    const dest = join(assetsRoot, assetKey);
    const { copyFileSync, mkdirSync } = await import('node:fs');
    const { dirname } = await import('node:path');
    mkdirSync(dirname(dest), { recursive: true });
    copyFileSync(assetPath, dest);

    ensured += 1;
  }

  return ensured;
}

/**
 * Post-seed assertion: every traditional glyph must resolve as practiceable
 * (PUBLISHED character + VERIFIED stroke set) — mirrors resolvePublishedGlyphs.
 */
export async function assertTraditionalCharactersPracticeable(
  client: PrismaClient,
): Promise<{ checked: number; failures: string[] }> {
  const index = loadZhIndex();
  const glyphs = index.characters
    .filter((c) => c.scriptVariant === 'CHINESE_TRADITIONAL')
    .map((c) => c.glyph);

  const rows = await client.character.findMany({
    where: {
      glyph: { in: glyphs },
      languageCode: 'zh',
      scriptVariant: ScriptVariant.CHINESE_TRADITIONAL,
      status: ContentStatus.PUBLISHED,
    },
    select: {
      glyph: true,
      strokeSets: { select: { qualityStatus: true } },
    },
  });

  const byGlyph = new Map(rows.map((r) => [r.glyph, r]));
  const failures: string[] = [];
  for (const glyph of glyphs) {
    const row = byGlyph.get(glyph);
    if (!row) {
      failures.push(`${glyph}: no PUBLISHED CHINESE_TRADITIONAL character`);
      continue;
    }
    const hasVerified = row.strokeSets.some((s) => s.qualityStatus === QualityStatus.VERIFIED);
    if (!hasVerified) {
      failures.push(`${glyph}: no VERIFIED stroke set`);
    }
  }
  return { checked: glyphs.length, failures };
}
