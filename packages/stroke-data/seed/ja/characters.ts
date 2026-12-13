// Japanese seed character data — top 40 common Kanji with full readings.
// Used by packages/db/prisma/seed.ts to populate the ja-jlpt track.
export interface JaSeedReading {
  type: 'ONYOMI' | 'KUNYOMI';
  reading: string;
  sortOrder: number;
}

export interface JaSeedCharacter {
  glyph: string;
  unicodeSequence: string;
  strokeCount: number;
  radical?: string;
  meaningSummary: string;
  meanings: string[];
  readings: JaSeedReading[];
}

export const jaSeedCharacters: JaSeedCharacter[] = [
  {
    glyph: '日',
    unicodeSequence: 'U+65E5',
    strokeCount: 4,
    radical: '日',
    meaningSummary: 'sun, day',
    meanings: ['sun', 'day', 'Japan'],
    readings: [
      { type: 'ONYOMI', reading: 'ニチ', sortOrder: 0 },
      { type: 'ONYOMI', reading: 'ジツ', sortOrder: 1 },
      { type: 'KUNYOMI', reading: 'ひ', sortOrder: 2 },
      { type: 'KUNYOMI', reading: 'か', sortOrder: 3 },
    ],
  },
  {
    glyph: '月',
    unicodeSequence: 'U+6708',
    strokeCount: 4,
    radical: '月',
    meaningSummary: 'month, moon',
    meanings: ['month', 'moon'],
    readings: [
      { type: 'ONYOMI', reading: 'ゲツ', sortOrder: 0 },
      { type: 'ONYOMI', reading: 'ガツ', sortOrder: 1 },
      { type: 'KUNYOMI', reading: 'つき', sortOrder: 2 },
    ],
  },
  {
    glyph: '火',
    unicodeSequence: 'U+706B',
    strokeCount: 4,
    radical: '火',
    meaningSummary: 'fire',
    meanings: ['fire'],
    readings: [
      { type: 'ONYOMI', reading: 'カ', sortOrder: 0 },
      { type: 'KUNYOMI', reading: 'ひ', sortOrder: 1 },
      { type: 'KUNYOMI', reading: 'ほ', sortOrder: 2 },
    ],
  },
  {
    glyph: '水',
    unicodeSequence: 'U+6C34',
    strokeCount: 4,
    radical: '水',
    meaningSummary: 'water',
    meanings: ['water'],
    readings: [
      { type: 'ONYOMI', reading: 'スイ', sortOrder: 0 },
      { type: 'KUNYOMI', reading: 'みず', sortOrder: 1 },
    ],
  },
  {
    glyph: '木',
    unicodeSequence: 'U+6728',
    strokeCount: 4,
    radical: '木',
    meaningSummary: 'tree, wood',
    meanings: ['tree', 'wood'],
    readings: [
      { type: 'ONYOMI', reading: 'モク', sortOrder: 0 },
      { type: 'KUNYOMI', reading: 'き', sortOrder: 1 },
      { type: 'KUNYOMI', reading: 'こ', sortOrder: 2 },
    ],
  },
  {
    glyph: '金',
    unicodeSequence: 'U+91D1',
    strokeCount: 8,
    radical: '金',
    meaningSummary: 'gold, money, metal',
    meanings: ['gold', 'money', 'metal'],
    readings: [
      { type: 'ONYOMI', reading: 'キン', sortOrder: 0 },
      { type: 'KUNYOMI', reading: 'かね', sortOrder: 1 },
    ],
  },
  {
    glyph: '土',
    unicodeSequence: 'U+571F',
    strokeCount: 3,
    radical: '土',
    meaningSummary: 'earth, soil',
    meanings: ['earth', 'soil'],
    readings: [
      { type: 'ONYOMI', reading: 'ド', sortOrder: 0 },
      { type: 'KUNYOMI', reading: 'つち', sortOrder: 1 },
    ],
  },
  {
    glyph: '人',
    unicodeSequence: 'U+4EBA',
    strokeCount: 2,
    radical: '人',
    meaningSummary: 'person, people',
    meanings: ['person', 'people'],
    readings: [
      { type: 'ONYOMI', reading: 'ジン', sortOrder: 0 },
      { type: 'KUNYOMI', reading: 'ひと', sortOrder: 1 },
    ],
  },
  {
    glyph: '大',
    unicodeSequence: 'U+5927',
    strokeCount: 3,
    radical: '大',
    meaningSummary: 'big, large',
    meanings: ['big', 'large'],
    readings: [
      { type: 'ONYOMI', reading: 'ダイ', sortOrder: 0 },
      { type: 'KUNYOMI', reading: 'おおきい', sortOrder: 1 },
    ],
  },
  {
    glyph: '小',
    unicodeSequence: 'U+5C0F',
    strokeCount: 3,
    radical: '小',
    meaningSummary: 'small',
    meanings: ['small'],
    readings: [
      { type: 'ONYOMI', reading: 'ショウ', sortOrder: 0 },
      { type: 'KUNYOMI', reading: 'ちいさい', sortOrder: 1 },
    ],
  },
  {
    glyph: '一',
    unicodeSequence: 'U+4E00',
    strokeCount: 1,
    radical: '一',
    meaningSummary: 'one',
    meanings: ['one'],
    readings: [
      { type: 'ONYOMI', reading: 'イチ', sortOrder: 0 },
    ],
  },
  {
    glyph: '二',
    unicodeSequence: 'U+4E8C',
    strokeCount: 2,
    radical: '二',
    meaningSummary: 'two',
    meanings: ['two'],
    readings: [
      { type: 'ONYOMI', reading: 'ニ', sortOrder: 0 },
    ],
  },
  {
    glyph: '三',
    unicodeSequence: 'U+4E09',
    strokeCount: 3,
    radical: '一',
    meaningSummary: 'three',
    meanings: ['three'],
    readings: [
      { type: 'ONYOMI', reading: 'サン', sortOrder: 0 },
    ],
  },
  {
    glyph: '四',
    unicodeSequence: 'U+56DB',
    strokeCount: 5,
    radical: '囗',
    meaningSummary: 'four',
    meanings: ['four'],
    readings: [
      { type: 'ONYOMI', reading: 'シ', sortOrder: 0 },
    ],
  },
  {
    glyph: '五',
    unicodeSequence: 'U+4E94',
    strokeCount: 4,
    radical: '二',
    meaningSummary: 'five',
    meanings: ['five'],
    readings: [
      { type: 'ONYOMI', reading: 'ゴ', sortOrder: 0 },
    ],
  },
  {
    glyph: '六',
    unicodeSequence: 'U+516D',
    strokeCount: 4,
    radical: '八',
    meaningSummary: 'six',
    meanings: ['six'],
    readings: [
      { type: 'ONYOMI', reading: 'ロク', sortOrder: 0 },
    ],
  },
  {
    glyph: '七',
    unicodeSequence: 'U+4E03',
    strokeCount: 2,
    radical: '一',
    meaningSummary: 'seven',
    meanings: ['seven'],
    readings: [
      { type: 'ONYOMI', reading: 'シチ', sortOrder: 0 },
    ],
  },
  {
    glyph: '八',
    unicodeSequence: 'U+516B',
    strokeCount: 2,
    radical: '八',
    meaningSummary: 'eight',
    meanings: ['eight'],
    readings: [
      { type: 'ONYOMI', reading: 'ハチ', sortOrder: 0 },
    ],
  },
  {
    glyph: '九',
    unicodeSequence: 'U+4E5D',
    strokeCount: 2,
    radical: '乙',
    meaningSummary: 'nine',
    meanings: ['nine'],
    readings: [
      { type: 'ONYOMI', reading: 'キュウ', sortOrder: 0 },
    ],
  },
  {
    glyph: '十',
    unicodeSequence: 'U+5341',
    strokeCount: 2,
    radical: '十',
    meaningSummary: 'ten',
    meanings: ['ten'],
    readings: [
      { type: 'ONYOMI', reading: 'ジュウ', sortOrder: 0 },
    ],
  },
  {
    glyph: '百',
    unicodeSequence: 'U+767E',
    strokeCount: 6,
    radical: '白',
    meaningSummary: 'hundred',
    meanings: ['hundred'],
    readings: [
      { type: 'ONYOMI', reading: 'ヒャク', sortOrder: 0 },
    ],
  },
  {
    glyph: '千',
    unicodeSequence: 'U+5343',
    strokeCount: 3,
    radical: '十',
    meaningSummary: 'thousand',
    meanings: ['thousand'],
    readings: [
      { type: 'ONYOMI', reading: 'セン', sortOrder: 0 },
    ],
  },
  {
    glyph: '万',
    unicodeSequence: 'U+4E07',
    strokeCount: 3,
    radical: '一',
    meaningSummary: 'ten thousand',
    meanings: ['ten thousand'],
    readings: [
      { type: 'ONYOMI', reading: 'マン', sortOrder: 0 },
    ],
  },
  {
    glyph: '年',
    unicodeSequence: 'U+5E74',
    strokeCount: 6,
    radical: '干',
    meaningSummary: 'year',
    meanings: ['year'],
    readings: [
      { type: 'ONYOMI', reading: 'ネン', sortOrder: 0 },
      { type: 'KUNYOMI', reading: 'とし', sortOrder: 1 },
    ],
  },
  {
    glyph: '時',
    unicodeSequence: 'U+6642',
    strokeCount: 10,
    radical: '日',
    meaningSummary: 'time, hour',
    meanings: ['time', 'hour'],
    readings: [
      { type: 'ONYOMI', reading: 'ジ', sortOrder: 0 },
      { type: 'KUNYOMI', reading: 'とき', sortOrder: 1 },
    ],
  },
  {
    glyph: '分',
    unicodeSequence: 'U+5206',
    strokeCount: 4,
    radical: '刀',
    meaningSummary: 'minute, part',
    meanings: ['minute', 'part'],
    readings: [
      { type: 'ONYOMI', reading: 'ブン', sortOrder: 0 },
      { type: 'KUNYOMI', reading: 'わける', sortOrder: 1 },
    ],
  },
  {
    glyph: '今',
    unicodeSequence: 'U+4ECA',
    strokeCount: 4,
    radical: '人',
    meaningSummary: 'now, current',
    meanings: ['now', 'current'],
    readings: [
      { type: 'ONYOMI', reading: 'コン', sortOrder: 0 },
      { type: 'KUNYOMI', reading: 'いま', sortOrder: 1 },
    ],
  },
  {
    glyph: '午',
    unicodeSequence: 'U+5348',
    strokeCount: 4,
    radical: '十',
    meaningSummary: 'noon',
    meanings: ['noon'],
    readings: [
      { type: 'ONYOMI', reading: 'ゴ', sortOrder: 0 },
    ],
  },
  {
    glyph: '前',
    unicodeSequence: 'U+524D',
    strokeCount: 9,
    radical: '刀',
    meaningSummary: 'before, previous',
    meanings: ['before', 'previous'],
    readings: [
      { type: 'ONYOMI', reading: 'ゼン', sortOrder: 0 },
      { type: 'KUNYOMI', reading: 'まえ', sortOrder: 1 },
    ],
  },
  {
    glyph: '後',
    unicodeSequence: 'U+5F8C',
    strokeCount: 9,
    radical: '彳',
    meaningSummary: 'after, behind',
    meanings: ['after', 'behind'],
    readings: [
      { type: 'ONYOMI', reading: 'ゴ', sortOrder: 0 },
      { type: 'KUNYOMI', reading: 'あと', sortOrder: 1 },
    ],
  },
  {
    glyph: '学',
    unicodeSequence: 'U+5B66',
    strokeCount: 8,
    radical: '子',
    meaningSummary: 'study, learning',
    meanings: ['study', 'learning'],
    readings: [
      { type: 'ONYOMI', reading: 'ガク', sortOrder: 0 },
      { type: 'KUNYOMI', reading: 'まなぶ', sortOrder: 1 },
    ],
  },
  {
    glyph: '生',
    unicodeSequence: 'U+751F',
    strokeCount: 5,
    radical: '生',
    meaningSummary: 'life, birth',
    meanings: ['life', 'birth'],
    readings: [
      { type: 'ONYOMI', reading: 'セイ', sortOrder: 0 },
      { type: 'KUNYOMI', reading: 'いきる', sortOrder: 1 },
    ],
  },
  {
    glyph: '本',
    unicodeSequence: 'U+672C',
    strokeCount: 5,
    radical: '木',
    meaningSummary: 'book, origin',
    meanings: ['book', 'origin'],
    readings: [
      { type: 'ONYOMI', reading: 'ホン', sortOrder: 0 },
      { type: 'KUNYOMI', reading: 'もと', sortOrder: 1 },
    ],
  },
  {
    glyph: '国',
    unicodeSequence: 'U+56FD',
    strokeCount: 8,
    radical: '囗',
    meaningSummary: 'country',
    meanings: ['country'],
    readings: [
      { type: 'ONYOMI', reading: 'コク', sortOrder: 0 },
      { type: 'KUNYOMI', reading: 'くに', sortOrder: 1 },
    ],
  },
  {
    glyph: '山',
    unicodeSequence: 'U+5C71',
    strokeCount: 3,
    radical: '山',
    meaningSummary: 'mountain',
    meanings: ['mountain'],
    readings: [
      { type: 'ONYOMI', reading: 'サン', sortOrder: 0 },
      { type: 'KUNYOMI', reading: 'やま', sortOrder: 1 },
    ],
  },
  {
    glyph: '川',
    unicodeSequence: 'U+5DDD',
    strokeCount: 3,
    radical: '川',
    meaningSummary: 'river',
    meanings: ['river'],
    readings: [
      { type: 'ONYOMI', reading: 'セン', sortOrder: 0 },
      { type: 'KUNYOMI', reading: 'かわ', sortOrder: 1 },
    ],
  },
  {
    glyph: '田',
    unicodeSequence: 'U+7530',
    strokeCount: 5,
    radical: '田',
    meaningSummary: 'rice field',
    meanings: ['rice field'],
    readings: [
      { type: 'ONYOMI', reading: 'デン', sortOrder: 0 },
      { type: 'KUNYOMI', reading: 'た', sortOrder: 1 },
    ],
  },
  {
    glyph: '中',
    unicodeSequence: 'U+4E2D',
    strokeCount: 4,
    radical: '丨',
    meaningSummary: 'middle, center',
    meanings: ['middle', 'center'],
    readings: [
      { type: 'ONYOMI', reading: 'チュウ', sortOrder: 0 },
      { type: 'KUNYOMI', reading: 'なか', sortOrder: 1 },
    ],
  },
  {
    glyph: '上',
    unicodeSequence: 'U+4E0A',
    strokeCount: 3,
    radical: '一',
    meaningSummary: 'up, above',
    meanings: ['up', 'above'],
    readings: [
      { type: 'ONYOMI', reading: 'ジョウ', sortOrder: 0 },
      { type: 'KUNYOMI', reading: 'うえ', sortOrder: 1 },
    ],
  },
  {
    glyph: '下',
    unicodeSequence: 'U+4E0B',
    strokeCount: 3,
    radical: '一',
    meaningSummary: 'down, below',
    meanings: ['down', 'below'],
    readings: [
      { type: 'ONYOMI', reading: 'カ', sortOrder: 0 },
      { type: 'KUNYOMI', reading: 'した', sortOrder: 1 },
    ],
  },
];