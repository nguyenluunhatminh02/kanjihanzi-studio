// Chinese seed character data — top 40 common Simplified Hanzi with full pinyin/meanings.
// Used by packages/db/prisma/seed.ts to populate the zh-general track.
// Stroke counts are from common hanzi databases; pinyin includes tone marks.

export interface ZhSeedReading {
  type: 'PINYIN';
  reading: string;
  sortOrder: number;
}

export interface ZhSeedCharacter {
  glyph: string;
  unicodeSequence: string;
  strokeCount: number;
  radical?: string;
  meaningSummary: string;
  meanings: string[];
  readings: ZhSeedReading[];
}

export const zhSeedCharacters: ZhSeedCharacter[] = [
  {
    glyph: '的',
    unicodeSequence: 'U+7684',
    strokeCount: 8,
    radical: '白',
    meaningSummary: 'of, possessive particle',
    meanings: ['of', 'possessive particle'],
    readings: [
      { type: 'PINYIN', reading: 'de', sortOrder: 0 },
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
      { type: 'PINYIN', reading: 'yī', sortOrder: 0 },
    ],
  },
  {
    glyph: '是',
    unicodeSequence: 'U+662F',
    strokeCount: 9,
    radical: '日',
    meaningSummary: 'to be, is, yes',
    meanings: ['to be', 'is', 'yes'],
    readings: [
      { type: 'PINYIN', reading: 'shì', sortOrder: 0 },
    ],
  },
  {
    glyph: '不',
    unicodeSequence: 'U+4E0D',
    strokeCount: 4,
    radical: '一',
    meaningSummary: 'not, no',
    meanings: ['not', 'no'],
    readings: [
      { type: 'PINYIN', reading: 'bù', sortOrder: 0 },
    ],
  },
  {
    glyph: '了',
    unicodeSequence: 'U+4E86',
    strokeCount: 2,
    radical: '乙',
    meaningSummary: 'completed action particle',
    meanings: ['completed action particle'],
    readings: [
      { type: 'PINYIN', reading: 'le', sortOrder: 0 },
    ],
  },
  {
    glyph: '我',
    unicodeSequence: 'U+6211',
    strokeCount: 7,
    radical: '戈',
    meaningSummary: 'I, me',
    meanings: ['I', 'me'],
    readings: [
      { type: 'PINYIN', reading: 'wǒ', sortOrder: 0 },
    ],
  },
  {
    glyph: '在',
    unicodeSequence: 'U+5728',
    strokeCount: 6,
    radical: '土',
    meaningSummary: 'at, in, to be located',
    meanings: ['at', 'in', 'to be located'],
    readings: [
      { type: 'PINYIN', reading: 'zài', sortOrder: 0 },
    ],
  },
  {
    glyph: '有',
    unicodeSequence: 'U+6709',
    strokeCount: 6,
    radical: '月',
    meaningSummary: 'to have, there is',
    meanings: ['to have', 'there is'],
    readings: [
      { type: 'PINYIN', reading: 'yǒu', sortOrder: 0 },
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
      { type: 'PINYIN', reading: 'rén', sortOrder: 0 },
    ],
  },
  {
    glyph: '他',
    unicodeSequence: 'U+4ED6',
    strokeCount: 5,
    radical: '亻',
    meaningSummary: 'he, him',
    meanings: ['he', 'him'],
    readings: [
      { type: 'PINYIN', reading: 'tā', sortOrder: 0 },
    ],
  },
  {
    glyph: '这',
    unicodeSequence: 'U+8FD9',
    strokeCount: 7,
    radical: '辶',
    meaningSummary: 'this',
    meanings: ['this'],
    readings: [
      { type: 'PINYIN', reading: 'zhè', sortOrder: 0 },
    ],
  },
  {
    glyph: '个',
    unicodeSequence: 'U+4E2A',
    strokeCount: 3,
    radical: '人',
    meaningSummary: 'measure word, individual',
    meanings: ['measure word', 'individual'],
    readings: [
      { type: 'PINYIN', reading: 'gè', sortOrder: 0 },
    ],
  },
  {
    glyph: '上',
    unicodeSequence: 'U+4E0A',
    strokeCount: 3,
    radical: '一',
    meaningSummary: 'up, above, on',
    meanings: ['up', 'above', 'on'],
    readings: [
      { type: 'PINYIN', reading: 'shàng', sortOrder: 0 },
    ],
  },
  {
    glyph: '下',
    unicodeSequence: 'U+4E0B',
    strokeCount: 3,
    radical: '一',
    meaningSummary: 'down, below, under',
    meanings: ['down', 'below', 'under'],
    readings: [
      { type: 'PINYIN', reading: 'xià', sortOrder: 0 },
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
      { type: 'PINYIN', reading: 'zhōng', sortOrder: 0 },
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
      { type: 'PINYIN', reading: 'dà', sortOrder: 0 },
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
      { type: 'PINYIN', reading: 'xiǎo', sortOrder: 0 },
    ],
  },
  {
    glyph: '来',
    unicodeSequence: 'U+6765',
    strokeCount: 7,
    radical: '木',
    meaningSummary: 'to come',
    meanings: ['to come'],
    readings: [
      { type: 'PINYIN', reading: 'lái', sortOrder: 0 },
    ],
  },
  {
    glyph: '去',
    unicodeSequence: 'U+53BB',
    strokeCount: 5,
    radical: '厶',
    meaningSummary: 'to go, to leave',
    meanings: ['to go', 'to leave'],
    readings: [
      { type: 'PINYIN', reading: 'qù', sortOrder: 0 },
    ],
  },
  {
    glyph: '说',
    unicodeSequence: 'U+8BF4',
    strokeCount: 9,
    radical: '讠',
    meaningSummary: 'to say, to speak',
    meanings: ['to say', 'to speak'],
    readings: [
      { type: 'PINYIN', reading: 'shuō', sortOrder: 0 },
    ],
  },
  {
    glyph: '就',
    unicodeSequence: 'U+5C31',
    strokeCount: 12,
    radical: '尢',
    meaningSummary: 'then, just, at once',
    meanings: ['then', 'just', 'at once'],
    readings: [
      { type: 'PINYIN', reading: 'jiù', sortOrder: 0 },
    ],
  },
  {
    glyph: '会',
    unicodeSequence: 'U+4F1A',
    strokeCount: 6,
    radical: '人',
    meaningSummary: 'can, meeting, will',
    meanings: ['can', 'meeting', 'will'],
    readings: [
      { type: 'PINYIN', reading: 'huì', sortOrder: 0 },
    ],
  },
  {
    glyph: '好',
    unicodeSequence: 'U+597D',
    strokeCount: 6,
    radical: '女',
    meaningSummary: 'good, well, like',
    meanings: ['good', 'well', 'like'],
    readings: [
      { type: 'PINYIN', reading: 'hǎo', sortOrder: 0 },
    ],
  },
  {
    glyph: '都',
    unicodeSequence: 'U+90FD',
    strokeCount: 10,
    radical: '阝',
    meaningSummary: 'all, both',
    meanings: ['all', 'both'],
    readings: [
      { type: 'PINYIN', reading: 'dōu', sortOrder: 0 },
    ],
  },
  {
    glyph: '要',
    unicodeSequence: 'U+8981',
    strokeCount: 9,
    radical: '覀',
    meaningSummary: 'want, need, will',
    meanings: ['want', 'need', 'will'],
    readings: [
      { type: 'PINYIN', reading: 'yào', sortOrder: 0 },
    ],
  },
  {
    glyph: '到',
    unicodeSequence: 'U+5230',
    strokeCount: 8,
    radical: '刂',
    meaningSummary: 'to arrive, to reach',
    meanings: ['to arrive', 'to reach'],
    readings: [
      { type: 'PINYIN', reading: 'dào', sortOrder: 0 },
    ],
  },
  {
    glyph: '着',
    unicodeSequence: 'U+7740',
    strokeCount: 11,
    radical: '目',
    meaningSummary: 'aspect particle, to wear',
    meanings: ['aspect particle', 'to wear'],
    readings: [
      { type: 'PINYIN', reading: 'zhe', sortOrder: 0 },
    ],
  },
  {
    glyph: '看',
    unicodeSequence: 'U+770B',
    strokeCount: 9,
    radical: '目',
    meaningSummary: 'to see, to look, to watch',
    meanings: ['to see', 'to look', 'to watch'],
    readings: [
      { type: 'PINYIN', reading: 'kàn', sortOrder: 0 },
    ],
  },
  {
    glyph: '天',
    unicodeSequence: 'U+5929',
    strokeCount: 4,
    radical: '大',
    meaningSummary: 'sky, day, heaven',
    meanings: ['sky', 'day', 'heaven'],
    readings: [
      { type: 'PINYIN', reading: 'tiān', sortOrder: 0 },
    ],
  },
  {
    glyph: '时',
    unicodeSequence: 'U+65F6',
    strokeCount: 7,
    radical: '日',
    meaningSummary: 'time, hour, season',
    meanings: ['time', 'hour', 'season'],
    readings: [
      { type: 'PINYIN', reading: 'shí', sortOrder: 0 },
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
      { type: 'PINYIN', reading: 'nián', sortOrder: 0 },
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
      { type: 'PINYIN', reading: 'yuè', sortOrder: 0 },
    ],
  },
  {
    glyph: '日',
    unicodeSequence: 'U+65E5',
    strokeCount: 4,
    radical: '日',
    meaningSummary: 'sun, day, date',
    meanings: ['sun', 'day', 'date'],
    readings: [
      { type: 'PINYIN', reading: 'rì', sortOrder: 0 },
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
      { type: 'PINYIN', reading: 'shuǐ', sortOrder: 0 },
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
      { type: 'PINYIN', reading: 'huǒ', sortOrder: 0 },
    ],
  },
  {
    glyph: '木',
    unicodeSequence: 'U+6728',
    strokeCount: 4,
    radical: '木',
    meaningSummary: 'wood, tree',
    meanings: ['wood', 'tree'],
    readings: [
      { type: 'PINYIN', reading: 'mù', sortOrder: 0 },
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
      { type: 'PINYIN', reading: 'tǔ', sortOrder: 0 },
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
      { type: 'PINYIN', reading: 'jīn', sortOrder: 0 },
    ],
  },
  {
    glyph: '石',
    unicodeSequence: 'U+77F3',
    strokeCount: 5,
    radical: '石',
    meaningSummary: 'stone, rock',
    meanings: ['stone', 'rock'],
    readings: [
      { type: 'PINYIN', reading: 'shí', sortOrder: 0 },
    ],
  },
];
