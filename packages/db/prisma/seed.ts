/**
 * Database seed for KanjiHanzi Studio.
 * Run with: npx tsx prisma/seed.ts (or pnpm db:seed)
 *
 * Seeds:
 *  - Languages: ja, zh
 *  - Tracks: ja-jlpt (curriculum_version jlpt-oriented-2026) with levels N5..N1;
 *            zh-general (curriculum_version zh-general-2026) with levels Beginner..Advanced
 *  - Lessons per level, organized as units (Numbers, Time, ...) per PRD wireframe 10.3,
 *    each lesson containing 5-10 characters in order
 *  - Characters from packages/stroke-data seed indexes (JA -> ja track, ZH -> zh track)
 *    with full readings/meanings for the 40 most common characters; rest get minimal
 *    meaning + strokeCount
 *  - dataset_sources records: KanjiVG (CC BY-SA 3.0) for JA stroke sets,
 *    hanzi-writer-data (Arphic Public License) for ZH stroke sets,
 *    synthetic seed (CC0) for remaining synthetic fallback
 *  - character_stroke_sets rows with content checksums; REVIEWED for
 *    ingested licensed assets, UNVERIFIED for remaining synthetic
 *  - One admin user (admin@kanjihanzi.local / ChangeMe123!)
 *
 * Idempotent: re-running the seed will not create duplicates.
 */
import {
  PrismaClient,
  Prisma,
  ScriptVariant,
  ReadingType,
  QualityStatus,
  ContentStatus,
  UserRole,
  UserStatus,
} from '@prisma/client';
import { hash } from '@node-rs/argon2';
import { createHash } from 'node:crypto';
import { copyFileSync, existsSync, mkdirSync, readFileSync } from 'node:fs';
import { dirname, join, resolve } from 'node:path';
import { jaSeedCharacters } from '../../stroke-data/seed/ja/characters';
import { zhSeedCharacters } from '../../stroke-data/seed/zh/characters';

const prisma = new PrismaClient();

// ---------------------------------------------------------------------------
// Curriculum constants
// ---------------------------------------------------------------------------

const SEED_DATASET_VERSION = 'seed-2026.01';
const HANZIWRITER_DATASET_VERSION = 'hanziwriter-2.0.1';
const SEED_WRITING_STANDARD_JA = 'JAPANESE_STANDARD';
const SEED_WRITING_STANDARD_ZH = 'CHINESE_SIMPLIFIED_STANDARD';

const JA_CURRICULUM_VERSION = 'jlpt-oriented-2026';
const ZH_CURRICULUM_VERSION = 'zh-general-2026';

const JA_LEVELS = [
  {
    code: 'N5',
    name: 'N5 Beginner',
    sortOrder: 0,
    description: 'Numbers, days, people, directions, basic concepts',
  },
  {
    code: 'N4',
    name: 'N4 Elementary',
    sortOrder: 1,
    description: 'Daily activities, places, common verbs and adjectives',
  },
  {
    code: 'N3',
    name: 'N3 Intermediate',
    sortOrder: 2,
    description: 'Common abstract vocabulary and social contexts',
  },
  {
    code: 'N2',
    name: 'N2 Upper-Intermediate',
    sortOrder: 3,
    description: 'News, work, society and more abstract vocabulary',
  },
  {
    code: 'N1',
    name: 'N1 Advanced',
    sortOrder: 4,
    description: 'Advanced written vocabulary and less common forms',
  },
] as const;

const ZH_LEVELS = [
  {
    code: 'BEGINNER',
    name: 'Beginner',
    sortOrder: 0,
    description: 'Basic strokes, radicals and common characters',
  },
  {
    code: 'ELEMENTARY',
    name: 'Elementary',
    sortOrder: 1,
    description: 'Daily life, family, time and common activities',
  },
  {
    code: 'PRE_INTERMEDIATE',
    name: 'Pre-Intermediate',
    sortOrder: 2,
    description: 'Frequently used words and everyday contexts',
  },
  {
    code: 'INTERMEDIATE',
    name: 'Intermediate',
    sortOrder: 3,
    description: 'Work, education, society and compound vocabulary',
  },
  {
    code: 'UPPER_INTERMEDIATE',
    name: 'Upper-Intermediate',
    sortOrder: 4,
    description: 'Complex characters and longer texts',
  },
  {
    code: 'ADVANCED',
    name: 'Advanced',
    sortOrder: 5,
    description: 'Less common characters and academic vocabulary',
  },
] as const;

// ---------------------------------------------------------------------------
// Helper types
// ---------------------------------------------------------------------------

interface SeedReading {
  type: ReadingType;
  reading: string;
  sortOrder: number;
}

/** One example word stored in characters.vocabulary (JSONB, PRD 20.4). */
interface SeedVocabularyEntry {
  term: string;
  reading?: string;
  meaning: string;
}

/**
 * Example vocabulary per glyph for GET /characters/:id/vocabulary.
 * Keyed by glyph; applied to both JA and ZH characters when present.
 * Synthetic seed data (CC0) — reviewed against PRD section 10.4 wireframe.
 */
const SEED_VOCABULARY: Record<string, SeedVocabularyEntry[]> = {
  日: [
    { term: '日本', reading: 'にほん', meaning: 'Japan' },
    { term: '今日', reading: 'きょう', meaning: 'today' },
    { term: '日曜日', reading: 'にちようび', meaning: 'Sunday' },
  ],
  月: [
    { term: '今月', reading: 'こんげつ', meaning: 'this month' },
    { term: '月曜日', reading: 'げつようび', meaning: 'Monday' },
    { term: '一月', reading: 'いちがつ', meaning: 'January' },
  ],
  火: [
    { term: '火曜日', reading: 'かようび', meaning: 'Tuesday' },
    { term: '花火', reading: 'はなび', meaning: 'fireworks' },
  ],
  水: [
    { term: '水曜日', reading: 'すいようび', meaning: 'Wednesday' },
    { term: '水中', reading: 'すいちゅう', meaning: 'underwater' },
  ],
  木: [
    { term: '木曜日', reading: 'もくようび', meaning: 'Thursday' },
    { term: '木村', reading: 'きむら', meaning: 'Kimura (surname)' },
  ],
  人: [
    { term: '日本人', reading: 'にほんじん', meaning: 'Japanese person' },
    { term: '一人', reading: 'ひとり', meaning: 'one person' },
  ],
  大: [
    { term: '大学', reading: 'だいがく', meaning: 'university' },
    { term: '大きい', reading: 'おおきい', meaning: 'big' },
  ],
  山: [
    { term: '富士山', reading: 'ふじさん', meaning: 'Mount Fuji' },
    { term: '山道', reading: 'やまみち', meaning: 'mountain path' },
  ],
  本: [
    { term: '本屋', reading: 'ほんや', meaning: 'bookstore' },
    { term: '日本', reading: 'にほん', meaning: 'Japan' },
  ],
  学: [
    { term: '学校', reading: 'がっこう', meaning: 'school' },
    { term: '学生', reading: 'がくせい', meaning: 'student' },
  ],
  年: [
    { term: '今年', reading: 'ことし', meaning: 'this year' },
    { term: '来年', reading: 'らいねん', meaning: 'next year' },
  ],
  // ZH examples (pinyin readings)
  的: [
    { term: '目的', reading: 'mùdì', meaning: 'purpose' },
    { term: '的确', reading: 'díquè', meaning: 'indeed' },
  ],
  是: [
    { term: '但是', reading: 'dànshì', meaning: 'but' },
    { term: '还是', reading: 'háishi', meaning: 'or' },
  ],
  我: [
    { term: '我们', reading: 'wǒmen', meaning: 'we / us' },
    { term: '自我', reading: 'zìwǒ', meaning: 'self' },
  ],
  他: [
    { term: '他们', reading: 'tāmen', meaning: 'they / them' },
    { term: '其他', reading: 'qítā', meaning: 'other' },
  ],
  天: [
    { term: '今天', reading: 'jīntiān', meaning: 'today' },
    { term: '天气', reading: 'tiānqì', meaning: 'weather' },
  ],
  时: [
    { term: '时间', reading: 'shíjiān', meaning: 'time' },
    { term: '时候', reading: 'shíhou', meaning: 'moment / time' },
  ],
  来: [
    { term: '回来', reading: 'huílái', meaning: 'come back' },
    { term: '未来', reading: 'wèilái', meaning: 'future' },
  ],
  好: [
    { term: '你好', reading: 'nǐhǎo', meaning: 'hello' },
    { term: '好看', reading: 'hǎokàn', meaning: 'good-looking' },
  ],
};

interface SeedLessonUnit {
  title: string;
  lessonTitles: string[];
  characters: string[]; // glyph strings, in order across lessons
}

// ---------------------------------------------------------------------------
// Curriculum definitions
// ---------------------------------------------------------------------------

function chunkArray<T>(arr: T[], size: number): T[][] {
  const result: T[][] = [];
  for (let i = 0; i < arr.length; i += size) {
    result.push(arr.slice(i, i + size));
  }
  return result;
}

function buildJaCurriculum(): Map<string, SeedLessonUnit[]> {
  const allJa = jaSeedCharacters.map((c) => c.glyph);
  const levelGlyphs: Record<string, string[]> = {
    N5: allJa.slice(0, 10),
    N4: allJa.slice(10, 18),
    N3: allJa.slice(18, 26),
    N2: allJa.slice(26, 33),
    N1: allJa.slice(33, 40),
  };

  const unitDefs: Record<string, SeedLessonUnit[]> = {
    N5: [
      {
        title: 'Unit 01 - Numbers',
        lessonTitles: [
          'Lesson 01 - Numbers 1-5',
          'Lesson 02 - Numbers 6-10',
          'Lesson 03 - Large Numbers',
        ],
        characters: levelGlyphs.N5,
      },
    ],
    N4: [
      {
        title: 'Unit 02 - Time & Calendar',
        lessonTitles: ['Lesson 04 - Time', 'Lesson 05 - Calendar'],
        characters: levelGlyphs.N4,
      },
    ],
    N3: [
      {
        title: 'Unit 03 - Nature & Elements',
        lessonTitles: ['Lesson 06 - Nature', 'Lesson 07 - Elements'],
        characters: levelGlyphs.N3,
      },
    ],
    N2: [
      {
        title: 'Unit 04 - People & Society',
        lessonTitles: ['Lesson 08 - People', 'Lesson 09 - Society'],
        characters: levelGlyphs.N2,
      },
    ],
    N1: [
      {
        title: 'Unit 05 - Abstract Concepts',
        lessonTitles: ['Lesson 10 - Abstract Vocabulary'],
        characters: levelGlyphs.N1,
      },
    ],
  };

  return new Map(Object.entries(unitDefs));
}

function buildZhCurriculum(): Map<string, SeedLessonUnit[]> {
  const allZh = zhSeedCharacters.map((c) => c.glyph);
  const levelGlyphs: Record<string, string[]> = {
    BEGINNER: allZh.slice(0, 10),
    ELEMENTARY: allZh.slice(10, 18),
    PRE_INTERMEDIATE: allZh.slice(18, 26),
    INTERMEDIATE: allZh.slice(26, 33),
    UPPER_INTERMEDIATE: allZh.slice(33, 38),
    ADVANCED: allZh.slice(38, 40),
  };

  const unitDefs: Record<string, SeedLessonUnit[]> = {
    BEGINNER: [
      {
        title: 'Unit 01 - Basic Characters',
        lessonTitles: ['Lesson 01 - Foundational', 'Lesson 02 - Everyday Words'],
        characters: levelGlyphs.BEGINNER,
      },
    ],
    ELEMENTARY: [
      {
        title: 'Unit 02 - Time & Nature',
        lessonTitles: ['Lesson 03 - Time', 'Lesson 04 - Nature'],
        characters: levelGlyphs.ELEMENTARY,
      },
    ],
    PRE_INTERMEDIATE: [
      {
        title: 'Unit 03 - Actions & Descriptions',
        lessonTitles: ['Lesson 05 - Actions', 'Lesson 06 - Descriptions'],
        characters: levelGlyphs.PRE_INTERMEDIATE,
      },
    ],
    INTERMEDIATE: [
      {
        title: 'Unit 04 - Daily Life',
        lessonTitles: ['Lesson 07 - Daily Life', 'Lesson 08 - Common Verbs'],
        characters: levelGlyphs.INTERMEDIATE,
      },
    ],
    UPPER_INTERMEDIATE: [
      {
        title: 'Unit 05 - Elements',
        lessonTitles: ['Lesson 09 - Elements & Materials'],
        characters: levelGlyphs.UPPER_INTERMEDIATE,
      },
    ],
    ADVANCED: [
      {
        title: 'Unit 06 - Advanced',
        lessonTitles: ['Lesson 10 - Advanced Vocabulary'],
        characters: levelGlyphs.ADVANCED,
      },
    ],
  };

  return new Map(Object.entries(unitDefs));
}

// ---------------------------------------------------------------------------
// Seed implementation
// ---------------------------------------------------------------------------

export async function seed(client: PrismaClient = prisma): Promise<void> {
  console.log('[seed] starting...');

  // --- 1. Languages ------------------------------------------------------
  const jaLang = await upsertLanguage(client, 'ja', 'Japanese');
  const zhLang = await upsertLanguage(client, 'zh', 'Chinese');
  console.log('[seed] languages: ja, zh');

  // --- 2. Dataset sources for seed data ------------------------------------
  // JA stroke sets are imported from licensed KanjiVG (CC BY-SA 3.0).
  const kanjiVGSource = await upsertDatasetSource(client, {
    name: 'KanjiVG',
    sourceUrl: 'https://github.com/KanjiVG/kanjivg',
    licenseName: 'CC BY-SA 3.0',
    licenseUrl: 'https://creativecommons.org/licenses/by-sa/3.0/',
    copyrightNotice:
      'Copyright (C) 2009/2010/2011 Ulrich Apel. KanjiVG by Ulrich Apel — https://kanjivg.tagaini.net/. Attribution required; adaptations must be shared under CC BY-SA 3.0.',
    version: 'r20260714',
  });
  // Remaining synthetic fallback stroke sets stay project-internal CC0.
  const seedSource = await upsertDatasetSource(client, {
    name: 'KanjiHanzi Studio Synthetic Seed Data',
    sourceUrl: 'https://github.com/kanjihanzi/studio-seed',
    licenseName: 'Synthetic seed - project-internal, CC0',
    licenseUrl: 'https://creativecommons.org/publicdomain/zero/1.0/',
    copyrightNotice:
      'Synthetic seed data generated for KanjiHanzi Studio development. Released under CC0 1.0 Universal.',
    version: SEED_DATASET_VERSION,
  });
  // ZH stroke sets are ingested from hanzi-writer-data (Arphic Public License).
  // Stroke data extracted from Arphic Technology fonts by the Make Me A Hanzi project.
  // See packages/stroke-data/sources/hanziwriter/SOURCES.md and NOTICE.
  const hanziWriterSource = await upsertDatasetSource(client, {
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
    version: HANZIWRITER_DATASET_VERSION,
  });
  console.log('[seed] dataset sources created/updated (KanjiVG, synthetic, hanzi-writer)');

  // --- 3. Tracks & Levels ------------------------------------------------
  const jaTrack = await upsertTrack(client, {
    languageId: jaLang.id,
    code: 'ja-jlpt',
    name: 'Japanese Kanji (JLPT-oriented)',
    curriculumVersion: JA_CURRICULUM_VERSION,
    description:
      'JLPT-oriented Kanji learning track covering N5 through N1 levels. This is a curated learning pathway, not an official JLPT syllabus.',
    status: ContentStatus.PUBLISHED,
  });

  const zhTrack = await upsertTrack(client, {
    languageId: zhLang.id,
    code: 'zh-general',
    name: 'Chinese Hanzi (General)',
    curriculumVersion: ZH_CURRICULUM_VERSION,
    description: 'General Chinese Hanzi learning track from Beginner to Advanced levels.',
    status: ContentStatus.PUBLISHED,
  });

  const jaLevels = new Map<string, { id: string }>();
  for (const lvl of JA_LEVELS) {
    const level = await upsertLevel(client, {
      trackId: jaTrack.id,
      code: lvl.code,
      name: lvl.name,
      sortOrder: lvl.sortOrder,
      description: lvl.description,
    });
    jaLevels.set(lvl.code, level);
  }

  const zhLevels = new Map<string, { id: string }>();
  for (const lvl of ZH_LEVELS) {
    const level = await upsertLevel(client, {
      trackId: zhTrack.id,
      code: lvl.code,
      name: lvl.name,
      sortOrder: lvl.sortOrder,
      description: lvl.description,
    });
    zhLevels.set(lvl.code, level);
  }

  console.log('[seed] tracks and levels created');

  // --- 4. Characters -----------------------------------------------------
  const jaCharMap = new Map<string, string>(); // glyph -> id
  for (const ch of jaSeedCharacters) {
    const char = await upsertCharacter(client, {
      glyph: ch.glyph,
      unicodeSequence: ch.unicodeSequence,
      languageCode: 'ja',
      scriptVariant: ScriptVariant.JAPANESE_KANJI,
      meaningSummary: ch.meaningSummary,
      radical: ch.radical ?? null,
      strokeCount: ch.strokeCount,
      readings: ch.readings.map((r) => ({
        type: r.type as ReadingType,
        reading: r.reading,
        sortOrder: r.sortOrder,
      })),
      meanings: ch.meanings.map((m, i) => ({ meaning: m, language: 'en', sortOrder: i })),
      vocabulary: SEED_VOCABULARY[ch.glyph] ?? [],
    });
    jaCharMap.set(ch.glyph, char.id);
  }

  const zhCharMap = new Map<string, string>();
  for (const ch of zhSeedCharacters) {
    const char = await upsertCharacter(client, {
      glyph: ch.glyph,
      unicodeSequence: ch.unicodeSequence,
      languageCode: 'zh',
      scriptVariant: ScriptVariant.CHINESE_SIMPLIFIED,
      meaningSummary: ch.meaningSummary,
      radical: ch.radical ?? null,
      strokeCount: ch.strokeCount,
      readings: ch.readings.map((r) => ({
        type: r.type as ReadingType,
        reading: r.reading,
        sortOrder: r.sortOrder,
      })),
      meanings: ch.meanings.map((m, i) => ({ meaning: m, language: 'en', sortOrder: i })),
      vocabulary: SEED_VOCABULARY[ch.glyph] ?? [],
    });
    zhCharMap.set(ch.glyph, char.id);
  }

  console.log(`[seed] characters: ja=${jaCharMap.size}, zh=${zhCharMap.size}`);

  // --- 5. Lessons & lesson_characters ------------------------------------
  const jaCurriculum = buildJaCurriculum();
  for (const [levelCode, units] of jaCurriculum) {
    const levelId = jaLevels.get(levelCode)?.id;
    if (!levelId) throw new Error(`JA level ${levelCode} not found`);
    await seedLessonsForLevel(client, levelId, units, jaCharMap);
  }

  const zhCurriculum = buildZhCurriculum();
  for (const [levelCode, units] of zhCurriculum) {
    const levelId = zhLevels.get(levelCode)?.id;
    if (!levelId) throw new Error(`ZH level ${levelCode} not found`);
    await seedLessonsForLevel(client, levelId, units, zhCharMap);
  }

  console.log('[seed] lessons and lesson_characters created');

  // --- 6. Stroke sets ----------------------------------------------------
  // Licensed ingested assets use content checksums and REVIEWED; anything
  // still synthetic (missing licensed source geometry) stays UNVERIFIED.
  let strokeSetCount = 0;
  for (const [glyph, charId] of jaCharMap) {
    const ch = jaSeedCharacters.find((c) => c.glyph === glyph);
    if (!ch) continue;
    const assetPath = resolveSeedAssetPath('ja', glyph);
    const meta = assetPath ? inspectSeedAsset(assetPath) : null;
    const ingested =
      meta !== null && meta.license === 'CC BY-SA 3.0' && meta.qualityStatus === 'REVIEWED';
    const checksum = assetPath
      ? contentChecksum(assetPath)
      : computeChecksum(glyph, ch.strokeCount, 'ja');
    const datasetVersion = meta?.datasetVersion ?? SEED_DATASET_VERSION;
    const coordinateSystem = meta?.coordinateSystem ?? { width: 109, height: 109 };
    const strokeCount = meta?.strokeCount ?? ch.strokeCount;
    const directionVerified = meta?.directionVerified ?? false;
    const qualityStatus = ingested ? QualityStatus.REVIEWED : QualityStatus.UNVERIFIED;
    const sourceId = ingested ? kanjiVGSource.id : seedSource.id;
    const jaAssetKey = `JAPANESE_KANJI/${charId}/${datasetVersion}/${checksum}.json`;
    await upsertStrokeSet(client, {
      characterId: charId,
      sourceId,
      writingStandard: SEED_WRITING_STANDARD_JA,
      datasetVersion,
      strokeCount,
      coordinateSystem,
      assetKey: jaAssetKey,
      checksum,
      directionVerified,
      qualityStatus,
    });
    if (assetPath) copySeedAsset('ja', glyph, jaAssetKey);
    strokeSetCount++;
  }

  for (const [glyph, charId] of zhCharMap) {
    const ch = zhSeedCharacters.find((c) => c.glyph === glyph);
    if (!ch) continue;
    const assetPath = resolveSeedAssetPath('zh', glyph);
    const meta = assetPath ? inspectSeedAsset(assetPath) : null;
    const ingested =
      meta !== null &&
      meta.license === 'Arphic Public License (APL)' &&
      meta.qualityStatus === 'REVIEWED';
    const checksum = assetPath
      ? contentChecksum(assetPath)
      : computeChecksum(glyph, ch.strokeCount, 'zh');
    const datasetVersion = meta?.datasetVersion ?? SEED_DATASET_VERSION;
    const coordinateSystem = meta?.coordinateSystem ?? { width: 1000, height: 1000 };
    const strokeCount = meta?.strokeCount ?? ch.strokeCount;
    const directionVerified = meta?.directionVerified ?? false;
    const qualityStatus = ingested ? QualityStatus.REVIEWED : QualityStatus.UNVERIFIED;
    const sourceId = ingested ? hanziWriterSource.id : seedSource.id;
    const zhAssetKey = `CHINESE_SIMPLIFIED/${charId}/${datasetVersion}/${checksum}.json`;
    await upsertStrokeSet(client, {
      characterId: charId,
      sourceId,
      writingStandard: SEED_WRITING_STANDARD_ZH,
      datasetVersion,
      strokeCount,
      coordinateSystem,
      assetKey: zhAssetKey,
      checksum,
      directionVerified,
      qualityStatus,
    });
    if (assetPath) copySeedAsset('zh', glyph, zhAssetKey);
    strokeSetCount++;
  }

  console.log(`[seed] stroke sets: ${strokeSetCount}`);

  // --- 7. Admin user -----------------------------------------------------
  await upsertAdminUser(client);
  console.log('[seed] admin user ensured');

  // --- 8. Curriculum character mappings -----------------------------------
  let mappingCount = 0;
  for (const [glyph, charId] of jaCharMap) {
    const levelCode = findLevelForGlyph(glyph, jaCurriculum);
    if (!levelCode) continue;
    const levelId = jaLevels.get(levelCode)?.id;
    if (!levelId) continue;
    await upsertCurriculumMapping(client, {
      characterId: charId,
      trackId: jaTrack.id,
      levelId,
      curriculumVersion: JA_CURRICULUM_VERSION,
      classification: 'REQUIRED',
    });
    mappingCount++;
  }

  for (const [glyph, charId] of zhCharMap) {
    const levelCode = findLevelForGlyph(glyph, zhCurriculum);
    if (!levelCode) continue;
    const levelId = zhLevels.get(levelCode)?.id;
    if (!levelId) continue;
    await upsertCurriculumMapping(client, {
      characterId: charId,
      trackId: zhTrack.id,
      levelId,
      curriculumVersion: ZH_CURRICULUM_VERSION,
      classification: 'REQUIRED',
    });
    mappingCount++;
  }

  console.log(`[seed] curriculum mappings: ${mappingCount}`);

  // --- 9. Quality status report ------------------------------------------
  const qualityCounts = await client.characterStrokeSet.groupBy({
    by: ['qualityStatus'],
    _count: { _all: true },
  });
  const characterCounts = await client.$queryRaw<
    Array<{ quality_status: string; characters: bigint }>
  >`
    SELECT quality_status, COUNT(DISTINCT character_id) AS characters
    FROM character_stroke_sets
    GROUP BY quality_status
    ORDER BY quality_status
  `;
  console.log('[seed] character counts by quality status:');
  for (const row of characterCounts) {
    const sets =
      qualityCounts.find((q) => q.qualityStatus === row.quality_status)?._count._all ?? 0;
    console.log(`  ${row.quality_status}: ${row.characters} characters (${sets} stroke sets)`);
  }
  console.log('[seed] done');
}

// ---------------------------------------------------------------------------
// Upsert helpers
// ---------------------------------------------------------------------------

async function upsertLanguage(client: PrismaClient, code: string, name: string) {
  return client.language.upsert({
    where: { code },
    create: { code, name },
    update: { name },
  });
}

async function upsertDatasetSource(
  client: PrismaClient,
  data: {
    name: string;
    sourceUrl: string;
    licenseName: string;
    licenseUrl: string;
    copyrightNotice: string;
    version: string;
  },
) {
  const existing = await client.datasetSource.findFirst({
    where: { name: data.name, version: data.version },
  });
  if (existing) {
    return client.datasetSource.update({
      where: { id: existing.id },
      data: {
        sourceUrl: data.sourceUrl,
        licenseName: data.licenseName,
        licenseUrl: data.licenseUrl,
        copyrightNotice: data.copyrightNotice,
      },
    });
  }
  return client.datasetSource.create({ data });
}

async function upsertTrack(
  client: PrismaClient,
  data: {
    languageId: string;
    code: string;
    name: string;
    curriculumVersion: string;
    description: string;
    status: ContentStatus;
  },
) {
  const existing = await client.learningTrack.findFirst({
    where: { languageId: data.languageId, code: data.code },
  });
  if (existing) {
    return client.learningTrack.update({
      where: { id: existing.id },
      data: {
        name: data.name,
        curriculumVersion: data.curriculumVersion,
        description: data.description,
        status: data.status,
      },
    });
  }
  return client.learningTrack.create({ data });
}

async function upsertLevel(
  client: PrismaClient,
  data: {
    trackId: string;
    code: string;
    name: string;
    sortOrder: number;
    description: string;
  },
) {
  const existing = await client.learningLevel.findFirst({
    where: { trackId: data.trackId, code: data.code },
  });
  if (existing) {
    return client.learningLevel.update({
      where: { id: existing.id },
      data: {
        name: data.name,
        sortOrder: data.sortOrder,
        description: data.description,
      },
    });
  }
  return client.learningLevel.create({ data });
}

async function upsertCharacter(
  client: PrismaClient,
  data: {
    glyph: string;
    unicodeSequence: string;
    languageCode: string;
    scriptVariant: ScriptVariant;
    meaningSummary: string;
    radical: string | null;
    strokeCount: number;
    readings: SeedReading[];
    meanings: { meaning: string; language: string; sortOrder: number }[];
    vocabulary?: SeedVocabularyEntry[];
  },
) {
  const existing = await client.character.findFirst({
    where: {
      languageCode: data.languageCode,
      scriptVariant: data.scriptVariant,
      unicodeSequence: data.unicodeSequence,
    },
    include: { readings: true, meanings: true },
  });

  if (existing) {
    const char = await client.character.update({
      where: { id: existing.id },
      data: {
        glyph: data.glyph,
        meaningSummary: data.meaningSummary,
        radical: data.radical,
        strokeCount: data.strokeCount,
        vocabulary: (data.vocabulary ?? []) as unknown as Prisma.InputJsonValue,
        status: ContentStatus.PUBLISHED,
      },
    });

    // Replace readings and meanings
    await client.characterReading.deleteMany({ where: { characterId: char.id } });
    await client.characterMeaning.deleteMany({ where: { characterId: char.id } });

    for (const r of data.readings) {
      await client.characterReading.create({
        data: {
          characterId: char.id,
          readingType: r.type,
          reading: r.reading,
          sortOrder: r.sortOrder,
        },
      });
    }

    for (const m of data.meanings) {
      await client.characterMeaning.create({
        data: {
          characterId: char.id,
          meaning: m.meaning,
          language: m.language,
          sortOrder: m.sortOrder,
        },
      });
    }

    return char;
  }

  return client.character.create({
    data: {
      glyph: data.glyph,
      unicodeSequence: data.unicodeSequence,
      languageCode: data.languageCode,
      scriptVariant: data.scriptVariant,
      meaningSummary: data.meaningSummary,
      radical: data.radical,
      strokeCount: data.strokeCount,
      vocabulary: (data.vocabulary ?? []) as unknown as Prisma.InputJsonValue,
      status: ContentStatus.PUBLISHED,
      readings: {
        create: data.readings.map((r) => ({
          readingType: r.type,
          reading: r.reading,
          sortOrder: r.sortOrder,
        })),
      },
      meanings: {
        create: data.meanings.map((m) => ({
          meaning: m.meaning,
          language: m.language,
          sortOrder: m.sortOrder,
        })),
      },
    },
  });
}

async function upsertStrokeSet(
  client: PrismaClient,
  data: {
    characterId: string;
    sourceId: string;
    writingStandard: string;
    datasetVersion: string;
    strokeCount: number;
    coordinateSystem: Record<string, number>;
    assetKey: string;
    checksum: string;
    directionVerified: boolean;
    qualityStatus: QualityStatus;
  },
) {
  // One primary stroke set per character per writing standard. Match on
  // characterId+writingStandard so datasetVersion/checksum/quality updates
  // rewrite in place (idempotent) instead of leaving stale rows behind.
  const existing = await client.characterStrokeSet.findFirst({
    where: {
      characterId: data.characterId,
      writingStandard: data.writingStandard,
    },
    orderBy: { createdAt: 'asc' },
  });
  if (existing) {
    return client.characterStrokeSet.update({
      where: { id: existing.id },
      data: {
        sourceId: data.sourceId,
        datasetVersion: data.datasetVersion,
        strokeCount: data.strokeCount,
        coordinateSystem: data.coordinateSystem,
        assetKey: data.assetKey,
        checksum: data.checksum,
        directionVerified: data.directionVerified,
        qualityStatus: data.qualityStatus,
      },
    });
  }
  return client.characterStrokeSet.create({ data });
}

async function upsertCurriculumMapping(
  client: PrismaClient,
  data: {
    characterId: string;
    trackId: string;
    levelId: string;
    curriculumVersion: string;
    classification: string;
  },
) {
  const existing = await client.curriculumCharacterMapping.findFirst({
    where: {
      characterId: data.characterId,
      trackId: data.trackId,
      levelId: data.levelId,
      curriculumVersion: data.curriculumVersion,
    },
  });
  if (existing) {
    return existing;
  }
  return client.curriculumCharacterMapping.create({ data });
}

async function upsertAdminUser(client: PrismaClient) {
  const email = 'admin@kanjihanzi.local';
  const existing = await client.user.findUnique({ where: { email } });
  if (existing) {
    return existing;
  }

  // Default credentials are for local/CI seeding only. Production must supply
  // SEED_ADMIN_PASSWORD explicitly (CWE-798 hard-coded credentials).
  const devDefaultPassword = 'ChangeMe123!';
  const password = process.env.SEED_ADMIN_PASSWORD ?? devDefaultPassword;
  if (process.env.NODE_ENV === 'production' && !process.env.SEED_ADMIN_PASSWORD) {
    throw new Error(
      'SEED_ADMIN_PASSWORD must be set when seeding in production (refusing default admin credentials)',
    );
  }

  const passwordHash = await hash(password, {
    algorithm: 2, // Argon2id
    memoryCost: 19456, // 19 MiB
    timeCost: 2,
    parallelism: 1,
  });

  return client.user.create({
    data: {
      email,
      passwordHash,
      displayName: 'Admin',
      role: UserRole.ADMIN,
      status: UserStatus.ACTIVE,
    },
  });
}

// ---------------------------------------------------------------------------
// Lesson seeding
// ---------------------------------------------------------------------------

async function seedLessonsForLevel(
  client: PrismaClient,
  levelId: string,
  units: SeedLessonUnit[],
  charMap: Map<string, string>,
): Promise<void> {
  let lessonSortOrder = 0;

  for (const unit of units) {
    // Distribute characters across lessons within the unit
    const charsPerLesson = Math.max(
      5,
      Math.min(8, Math.ceil(unit.characters.length / unit.lessonTitles.length)),
    );
    const chunks = chunkArray(unit.characters, charsPerLesson);

    for (let i = 0; i < unit.lessonTitles.length && i < chunks.length; i++) {
      const lessonTitle = unit.lessonTitles[i];
      const lessonChars = chunks[i];

      if (lessonChars.length === 0) continue;

      const lesson = await upsertLesson(client, {
        levelId,
        title: `${unit.title} - ${lessonTitle}`,
        description: `Practice writing ${lessonChars.join(' ')} with stroke-order guidance.`,
        sortOrder: lessonSortOrder++,
        estimatedMinutes: Math.max(5, lessonChars.length * 2),
      });

      // Link characters to this lesson
      for (let charIdx = 0; charIdx < lessonChars.length; charIdx++) {
        const glyph = lessonChars[charIdx];
        const characterId = charMap.get(glyph);
        if (!characterId) {
          console.warn(`[seed] Warning: character '${glyph}' not found in map, skipping`);
          continue;
        }
        await upsertLessonCharacter(client, {
          lessonId: lesson.id,
          characterId,
          sortOrder: charIdx,
          isRequired: true,
        });
      }
    }
  }
}

async function upsertLesson(
  client: PrismaClient,
  data: {
    levelId: string;
    title: string;
    description: string;
    sortOrder: number;
    estimatedMinutes: number;
  },
) {
  const existing = await client.lesson.findFirst({
    where: { levelId: data.levelId, title: data.title },
  });
  if (existing) {
    return client.lesson.update({
      where: { id: existing.id },
      data: {
        description: data.description,
        sortOrder: data.sortOrder,
        estimatedMinutes: data.estimatedMinutes,
        status: ContentStatus.PUBLISHED,
      },
    });
  }
  return client.lesson.create({
    data: {
      levelId: data.levelId,
      title: data.title,
      description: data.description,
      sortOrder: data.sortOrder,
      estimatedMinutes: data.estimatedMinutes,
      status: ContentStatus.PUBLISHED,
    },
  });
}

async function upsertLessonCharacter(
  client: PrismaClient,
  data: {
    lessonId: string;
    characterId: string;
    sortOrder: number;
    isRequired: boolean;
  },
) {
  const existing = await client.lessonCharacter.findFirst({
    where: { lessonId: data.lessonId, characterId: data.characterId },
  });
  if (existing) {
    return client.lessonCharacter.update({
      where: { id: existing.id },
      data: { sortOrder: data.sortOrder, isRequired: data.isRequired },
    });
  }
  return client.lessonCharacter.create({ data });
}

// ---------------------------------------------------------------------------
// Utility functions
// ---------------------------------------------------------------------------

function computeChecksum(glyph: string, strokeCount: number, lang: string): string {
  const data = `${glyph}:${strokeCount}:${lang}:${SEED_DATASET_VERSION}`;
  return `sha256:${createHash('sha256').update(data).digest('hex')}`;
}

/** Content-addressed SHA-256 of an asset file (`sha256:<hex>`). */
function contentChecksum(filePath: string): string {
  const buf = readFileSync(filePath);
  return `sha256:${createHash('sha256').update(buf).digest('hex')}`;
}

/** Resolve the seed stroke JSON path for a glyph, or null if missing. */
function resolveSeedAssetPath(lang: 'ja' | 'zh', glyph: string): string | null {
  const repoRoot = resolve(__dirname, '..', '..', '..');
  const seedDir = join(repoRoot, 'packages', 'stroke-data', 'seed', lang);
  const unicodeHex = glyph.codePointAt(0)?.toString(16).padStart(4, '0').toUpperCase();
  if (!unicodeHex) return null;
  const candidates =
    lang === 'ja'
      ? [join(seedDir, 'kanji', `${unicodeHex.toLowerCase()}.json`)]
      : [
          join(seedDir, 'simplified', `U+${unicodeHex}.json`),
          join(seedDir, 'traditional', `U+${unicodeHex}.json`),
        ];
  return candidates.find((p) => existsSync(p)) ?? null;
}

interface SeedAssetMeta {
  license: string;
  qualityStatus: string;
  datasetVersion: string;
  strokeCount: number;
  coordinateSystem: Record<string, number>;
  directionVerified: boolean;
}

/** Read provenance/quality metadata from a seed stroke asset file. */
function inspectSeedAsset(filePath: string): SeedAssetMeta {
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
    datasetVersion: data.datasetVersion ?? SEED_DATASET_VERSION,
    strokeCount: data.strokeCount ?? 0,
    coordinateSystem: data.coordinateSystem ?? { width: 109, height: 109 },
    directionVerified: firstStroke?.directionVerified ?? false,
  };
}

/**
 * Copy a seed stroke JSON file into the API's static asset serving directory
 * using the assetKey path structure. The StrokeAssetController serves files
 * from STROKE_ASSETS_DIR (default: apps/api/public/strokes) at
 * /api/v1/strokes/<assetKey>. This bridges the seed filesystem layout
 * (packages/stroke-data/seed/<lang>/kanji|simplified|traditional/<hex>.json)
 * to the URL layout expected by the web client.
 */
function copySeedAsset(lang: 'ja' | 'zh', glyph: string, assetKey: string): void {
  const repoRoot = resolve(__dirname, '..', '..', '..');
  const seedDir = join(repoRoot, 'packages', 'stroke-data', 'seed', lang);
  // Seed layout: ja uses kanji/<hex>.json, zh uses simplified|traditional/U+<hex>.json.
  const unicodeHex = glyph.codePointAt(0)?.toString(16).padStart(4, '0').toUpperCase();
  if (!unicodeHex) return;
  const candidates =
    lang === 'ja'
      ? [join(seedDir, 'kanji', `${unicodeHex.toLowerCase()}.json`)]
      : [
          join(seedDir, 'simplified', `U+${unicodeHex}.json`),
          join(seedDir, 'traditional', `U+${unicodeHex}.json`),
        ];
  const source = candidates.find((p) => existsSync(p));
  if (!source) return;
  const assetsRoot =
    process.env.STROKE_ASSETS_DIR || join(repoRoot, 'apps', 'api', 'public', 'strokes');
  const dest = join(assetsRoot, assetKey);
  mkdirSync(dirname(dest), { recursive: true });
  copyFileSync(source, dest);
}

function findLevelForGlyph(
  glyph: string,
  curriculum: Map<string, SeedLessonUnit[]>,
): string | null {
  for (const [levelCode, units] of curriculum) {
    for (const unit of units) {
      if (unit.characters.includes(glyph)) {
        return levelCode;
      }
    }
  }
  return null;
}

// Only execute when run directly, not when imported by other tooling.
if (require.main === module) {
  seed()
    .then(() => prisma.$disconnect())
    .catch(async (error) => {
      console.error('[seed] failed:', error);
      await prisma.$disconnect();
      process.exit(1);
    });
}
