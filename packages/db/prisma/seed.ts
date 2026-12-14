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
import { jaSeedMnemonics } from '../../stroke-data/seed/ja/mnemonics';
import { zhSeedMnemonics } from '../../stroke-data/seed/zh/mnemonics';
import { JA_SEED_SENTENCES } from '../../stroke-data/seed/ja/sentences';
import { ZH_SEED_SENTENCES } from '../../stroke-data/seed/zh/sentences';
import {
  seedTraditionalChineseCharacters,
  assertTraditionalCharactersPracticeable,
} from './seed-traditional';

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

/** One example sentence stored in characters.sentences (JSONB). */
interface SeedSentenceEntry {
  text: string;
  reading?: string;
  meaning: string;
  language: string;
}

/**
 * Example sentences per glyph for GET /characters/:id detail.
 * Keyed by glyph; applied to both JA and ZH characters when present.
 * Kept deliberately small (FEW examples only) — extend as content grows.
 * Synthetic seed data (CC0).
 */
const SEED_SENTENCES: Record<string, SeedSentenceEntry[]> = {
  日: [
    {
      text: '今日はいい天気です。',
      reading: 'きょうは いい てんきです。',
      meaning: 'The weather is nice today.',
      language: 'en',
    },
    {
      text: '日本は美しい国です。',
      reading: 'にほんは うつくしい くにです。',
      meaning: 'Japan is a beautiful country.',
      language: 'en',
    },
  ],
  月: [
    {
      text: '今月は忙しいです。',
      reading: 'こんげつは いそがしいです。',
      meaning: 'I am busy this month.',
      language: 'en',
    },
  ],
  水: [
    {
      text: '水を飲みます。',
      reading: 'みずを のみます。',
      meaning: 'I drink water.',
      language: 'en',
    },
  ],
  // ZH examples (pinyin readings)
  的: [
    {
      text: '这是我的书。',
      reading: 'zhè shì wǒ de shū。',
      meaning: 'This is my book.',
      language: 'en',
    },
  ],
  好: [
    {
      text: '你好吗？',
      reading: 'nǐ hǎo ma?',
      meaning: 'How are you?',
      language: 'en',
    },
    {
      text: '今天天气很好。',
      reading: 'jīntiān tiānqì hěn hǎo。',
      meaning: 'The weather is very good today.',
      language: 'en',
    },
  ],
  我: [
    {
      text: '我是学生。',
      reading: 'wǒ shì xuéshēng。',
      meaning: 'I am a student.',
      language: 'en',
    },
  ],
};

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

// --- Curriculum designs --------------------------------------------------
// Source-of-truth track designs (units -> lessons -> glyphs). Converted into
// the level-keyed SeedLessonUnit map below; `minutes` documents the intended
// lesson length from the design.

interface CurriculumDesignLesson {
  title: string;
  glyphs: string[];
  minutes: number;
}

interface CurriculumDesignUnit {
  title: string;
  lessons: CurriculumDesignLesson[];
}

interface CurriculumDesign {
  track: string;
  units: CurriculumDesignUnit[];
}

const JA_CURRICULUM_DESIGN: CurriculumDesign = {
  track: 'ja-jlpt',
  units: [
    {
      title: 'Unit 01 - Numbers',
      lessons: [
        {
          title: 'Lesson 01 - Numbers 1-5',
          glyphs: ['一', '二', '三', '四', '五'],
          minutes: 15,
        },
        {
          title: 'Lesson 02 - Numbers 7-10 & Large Numbers',
          glyphs: ['七', '八', '九', '十', '百', '千', '万', '円'],
          minutes: 22,
        },
      ],
    },
    {
      title: 'Unit 02 - Time & Calendar',
      lessons: [
        {
          title: 'Lesson 03 - Time & Clock',
          glyphs: ['年', '月', '日', '時', '午', '今'],
          minutes: 18,
        },
        {
          title: 'Lesson 04 - Duration & Order',
          glyphs: ['分', '前', '後', '先', '毎', '朝'],
          minutes: 18,
        },
        {
          title: 'Lesson 05 - Seasons & Night',
          glyphs: ['春', '夏', '秋', '冬', '夜'],
          minutes: 15,
        },
      ],
    },
    {
      title: 'Unit 03 - Body & Senses',
      lessons: [
        {
          title: 'Lesson 06 - Body Parts & Strength',
          glyphs: ['口', '目', '耳', '手', '足', '立', '力'],
          minutes: 20,
        },
      ],
    },
    {
      title: 'Unit 04 - People & Family',
      lessons: [
        {
          title: 'Lesson 07 - People & Family',
          glyphs: ['人', '男', '女', '子', '生'],
          minutes: 15,
        },
      ],
    },
    {
      title: 'Unit 05 - Nature & Elements',
      lessons: [
        {
          title: 'Lesson 08 - Landscape & Trees',
          glyphs: ['山', '川', '林', '森', '土', '木'],
          minutes: 18,
        },
        {
          title: 'Lesson 09 - Water, Fire & Sky',
          glyphs: ['水', '火', '金', '田', '空', '気'],
          minutes: 18,
        },
        {
          title: 'Lesson 10 - Weather & Sea',
          glyphs: ['天', '風', '雨', '雪', '花', '海'],
          minutes: 18,
        },
      ],
    },
    {
      title: 'Unit 06 - Places & Directions',
      lessons: [
        {
          title: 'Lesson 11 - Position & Directions',
          glyphs: ['上', '下', '中', '左', '右', '東', '西'],
          minutes: 20,
        },
        {
          title: 'Lesson 12 - Compass & Towns',
          glyphs: ['南', '北', '駅', '町', '村', '市', '県'],
          minutes: 20,
        },
        {
          title: 'Lesson 13 - Country & Boundaries',
          glyphs: ['国', '外', '内', '間', '門'],
          minutes: 15,
        },
      ],
    },
    {
      title: 'Unit 07 - Learning & Thinking',
      lessons: [
        {
          title: 'Lesson 14 - School & Reading',
          glyphs: ['学', '校', '書', '本', '読'],
          minutes: 15,
        },
        {
          title: 'Lesson 15 - Communication',
          glyphs: ['話', '聞', '問', '教', '名'],
          minutes: 15,
        },
        {
          title: 'Lesson 16 - Speech & Thought',
          glyphs: ['言', '知', '思', '考', '何'],
          minutes: 15,
        },
      ],
    },
    {
      title: 'Unit 08 - Actions & Movement',
      lessons: [
        {
          title: 'Lesson 17 - Seeing & Moving',
          glyphs: ['見', '行', '来', '出', '歩'],
          minutes: 15,
        },
        {
          title: 'Lesson 18 - Daily Actions',
          glyphs: ['休', '食', '買', '売', '始'],
          minutes: 15,
        },
      ],
    },
    {
      title: 'Unit 09 - Descriptions & Adjectives',
      lessons: [
        {
          title: 'Lesson 19 - Size & Distance',
          glyphs: ['大', '小', '高', '安', '多', '少', '近', '遠'],
          minutes: 22,
        },
        {
          title: 'Lesson 20 - Age & Color',
          glyphs: ['新', '古', '長', '白', '黒', '青', '赤'],
          minutes: 20,
        },
      ],
    },
    {
      title: 'Unit 10 - Modern Life',
      lessons: [
        {
          title: 'Lesson 21 - Transport & Signals',
          glyphs: ['車', '電', '音', '番', '通'],
          minutes: 15,
        },
      ],
    },
  ],
};

// Design unit indexes per JA level (units stay in design order: N5 -> N1).
const JA_LEVEL_UNIT_INDEXES: Record<string, number[]> = {
  N5: [0, 1],
  N4: [2, 3],
  N3: [4, 5],
  N2: [6, 7],
  N1: [8, 9],
};

/**
 * Flatten a track design into the level-keyed SeedLessonUnit record. Each
 * design lesson becomes one SeedLessonUnit entry (its unit title + a single
 * lesson title + that lesson's glyphs) so seedLessonsForLevel's chunking
 * reproduces the design's per-lesson glyph lists exactly.
 */
function designToUnitDefs(
  design: CurriculumDesign,
  levelUnitIndexes: Record<string, number[]>,
): Record<string, SeedLessonUnit[]> {
  const unitDefs: Record<string, SeedLessonUnit[]> = {};
  for (const [levelCode, indexes] of Object.entries(levelUnitIndexes)) {
    unitDefs[levelCode] = indexes.flatMap((unitIndex) => {
      const unit = design.units[unitIndex];
      if (!unit) {
        throw new Error(`${design.track}: missing design unit at index ${unitIndex}`);
      }
      return unit.lessons.map((lesson) => ({
        title: unit.title,
        lessonTitles: [lesson.title],
        characters: [...lesson.glyphs],
      }));
    });
  }
  return unitDefs;
}

function buildJaCurriculum(): Map<string, SeedLessonUnit[]> {
  return new Map(Object.entries(designToUnitDefs(JA_CURRICULUM_DESIGN, JA_LEVEL_UNIT_INDEXES)));
}

const ZH_CURRICULUM_DESIGN: CurriculumDesign = {
  track: 'zh-general',
  units: [
    {
      title: 'Unit 01 - Numbers & Counting',
      lessons: [
        {
          title: 'Lesson 01 - Numbers 1-7',
          glyphs: ['一', '二', '三', '四', '五', '六', '七'],
          minutes: 14,
        },
        {
          title: 'Lesson 02 - Numbers 8-10 & Large Numbers',
          glyphs: ['八', '九', '十', '百', '千', '万', '个'],
          minutes: 14,
        },
      ],
    },
    {
      title: 'Unit 02 - Pronouns & Question Words',
      lessons: [
        {
          title: 'Lesson 03 - I, You, They & This',
          glyphs: ['我', '你', '他', '她', '们', '这'],
          minutes: 12,
        },
        {
          title: 'Lesson 04 - That, Which & Questions',
          glyphs: ['那', '哪', '谁', '什', '么', '几'],
          minutes: 12,
        },
      ],
    },
    {
      title: 'Unit 03 - Core Grammar Words',
      lessons: [
        {
          title: 'Lesson 05 - Essential Function Words',
          glyphs: ['的', '了', '也', '就', '都', '和'],
          minutes: 12,
        },
        {
          title: 'Lesson 06 - Degree, Existence & Copula',
          glyphs: ['很', '不', '在', '有', '是'],
          minutes: 10,
        },
      ],
    },
    {
      title: 'Unit 04 - Essential Verbs',
      lessons: [
        {
          title: 'Lesson 07 - Can, Go, Come & Want',
          glyphs: ['会', '到', '去', '来', '要'],
          minutes: 10,
        },
        {
          title: 'Lesson 08 - Say, See, Think & Know',
          glyphs: ['说', '看', '想', '知', '道'],
          minutes: 10,
        },
      ],
    },
    {
      title: 'Unit 05 - Family & People',
      lessons: [
        {
          title: 'Lesson 09 - Family & Love',
          glyphs: ['人', '妈', '爸', '家', '孩', '名', '爱'],
          minutes: 14,
        },
      ],
    },
    {
      title: 'Unit 06 - Body & Health',
      lessons: [
        {
          title: 'Lesson 10 - Body Parts',
          glyphs: ['口', '手', '头', '目', '心', '体'],
          minutes: 12,
        },
      ],
    },
    {
      title: 'Unit 07 - Nature & Elements',
      lessons: [
        {
          title: 'Lesson 11 - Earth & Elements',
          glyphs: ['山', '水', '火', '木', '土', '田', '石'],
          minutes: 14,
        },
        {
          title: 'Lesson 12 - Sky & Weather',
          glyphs: ['金', '天', '风', '云', '雪', '花'],
          minutes: 12,
        },
      ],
    },
    {
      title: 'Unit 08 - Time & Calendar',
      lessons: [
        {
          title: 'Lesson 13 - Time & Calendar',
          glyphs: ['年', '月', '日', '时', '今', '明', '间'],
          minutes: 14,
        },
      ],
    },
    {
      title: 'Unit 09 - Position & Directions',
      lessons: [
        {
          title: 'Lesson 14 - Position & Left/Right',
          glyphs: ['上', '下', '里', '外', '前', '后'],
          minutes: 12,
        },
        {
          title: 'Lesson 15 - Cardinal Directions',
          glyphs: ['左', '右', '东', '西', '南', '北'],
          minutes: 12,
        },
      ],
    },
    {
      title: 'Unit 10 - Places, Home & Transport',
      lessons: [
        {
          title: 'Lesson 16 - Places & Buildings',
          glyphs: ['地', '门', '窗', '房', '中', '国', '车'],
          minutes: 14,
        },
      ],
    },
    {
      title: 'Unit 11 - Everyday Actions',
      lessons: [
        {
          title: 'Lesson 17 - Study & Everyday Needs',
          glyphs: ['听', '读', '写', '吃', '喝'],
          minutes: 10,
        },
        {
          title: 'Lesson 18 - Movement Verbs',
          glyphs: ['走', '跑', '坐', '站', '做'],
          minutes: 10,
        },
      ],
    },
    {
      title: 'Unit 12 - Descriptions & Qualities',
      lessons: [
        {
          title: 'Lesson 19 - Size, Quantity & Quality',
          glyphs: ['大', '小', '好', '多', '少', '高'],
          minutes: 12,
        },
        {
          title: 'Lesson 20 - Length, Newness & Colors',
          glyphs: ['长', '新', '红', '白', '黑'],
          minutes: 10,
        },
      ],
    },
    {
      title: 'Unit 13 - Learning & Writing',
      lessons: [
        {
          title: 'Lesson 21 - Learning & Writing Materials',
          glyphs: ['学', '书', '字', '纸', '本'],
          minutes: 10,
        },
      ],
    },
  ],
};

// Design unit indexes per ZH level (units stay in design order: Beginner -> Advanced).
const ZH_LEVEL_UNIT_INDEXES: Record<string, number[]> = {
  BEGINNER: [0, 1, 2],
  ELEMENTARY: [3, 4],
  PRE_INTERMEDIATE: [5, 6],
  INTERMEDIATE: [7, 8],
  UPPER_INTERMEDIATE: [9, 10],
  ADVANCED: [11, 12],
};

function buildZhCurriculum(): Map<string, SeedLessonUnit[]> {
  return new Map(Object.entries(designToUnitDefs(ZH_CURRICULUM_DESIGN, ZH_LEVEL_UNIT_INDEXES)));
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
      vocabulary: ch.vocabulary?.length ? ch.vocabulary : (SEED_VOCABULARY[ch.glyph] ?? []),
      sentences: ch.sentences?.length ? ch.sentences : (JA_SEED_SENTENCES[ch.glyph] ?? []),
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
      vocabulary: ch.vocabulary?.length ? ch.vocabulary : (SEED_VOCABULARY[ch.glyph] ?? []),
      sentences: ch.sentences?.length ? ch.sentences : (ZH_SEED_SENTENCES[ch.glyph] ?? []),
    });
    zhCharMap.set(ch.glyph, char.id);
  }

  console.log(`[seed] characters: ja=${jaCharMap.size}, zh=${zhCharMap.size}`);

  // --- 4b. Traditional Chinese characters (F-05) -------------------------
  // Licensed hanzi-writer traditional glyphs (10) + VERIFIED stroke sets.
  const traditionalCount = await seedTraditionalChineseCharacters(
    client,
    hanziWriterSource.id,
  );
  console.log(`[seed] traditional characters ensured: ${traditionalCount}`);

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
    // Public stroke-data endpoint only serves VERIFIED sets.
    const qualityStatus = ingested ? QualityStatus.VERIFIED : QualityStatus.UNVERIFIED;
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
    // Public stroke-data endpoint only serves VERIFIED sets.
    const qualityStatus = ingested ? QualityStatus.VERIFIED : QualityStatus.UNVERIFIED;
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

  // --- 6b. Assert traditional glyphs resolve as practiceable (F-05) ------
  const traditionalCheck = await assertTraditionalCharactersPracticeable(client);
  if (traditionalCheck.failures.length > 0) {
    throw new Error(
      `[seed] traditional practiceable assertion failed: ${traditionalCheck.failures.join('; ')}`,
    );
  }
  console.log(
    `[seed] traditional practiceable assertion OK (${traditionalCheck.checked} glyphs)`,
  );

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
    sentences?: SeedSentenceEntry[];
    mnemonic?: string | null;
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
    // Wrap the update + delete-then-create replacement in one transaction so
    // a failure between deleteMany and the create loop cannot leave the
    // character without readings/meanings.
    return client.$transaction(async (tx) => {
      const char = await tx.character.update({
        where: { id: existing.id },
        data: {
          glyph: data.glyph,
          meaningSummary: data.meaningSummary,
          radical: data.radical,
          strokeCount: data.strokeCount,
          vocabulary: (data.vocabulary ?? []) as unknown as Prisma.InputJsonValue,
          sentences: (data.sentences ?? []) as unknown as Prisma.InputJsonValue,
          mnemonic: data.mnemonic ?? null,
          status: ContentStatus.PUBLISHED,
        },
      });

      await tx.characterReading.deleteMany({ where: { characterId: char.id } });
      await tx.characterMeaning.deleteMany({ where: { characterId: char.id } });

      for (const r of data.readings) {
        await tx.characterReading.create({
          data: {
            characterId: char.id,
            readingType: r.type,
            reading: r.reading,
            sortOrder: r.sortOrder,
          },
        });
      }

      for (const m of data.meanings) {
        await tx.characterMeaning.create({
          data: {
            characterId: char.id,
            meaning: m.meaning,
            language: m.language,
            sortOrder: m.sortOrder,
          },
        });
      }

      return char;
    });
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
      sentences: (data.sentences ?? []) as unknown as Prisma.InputJsonValue,
      mnemonic: data.mnemonic ?? null,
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
