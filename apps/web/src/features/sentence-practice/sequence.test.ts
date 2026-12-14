import { describe, expect, it } from 'vitest';
import { buildCharacterSequence, getCharacterOrdinal, isPracticeableCharacter } from './sequence';

/**
 * Session rows exclude punctuation/whitespace tokens, so positions have gaps.
 * These fixtures mirror the API's character rows for:
 *   "我每天早上七点起床，然后去学校学习中文。"
 * tokens: 我0 每1 天2 早3 上4 七5 点6 起7 床8 ，9 然10 后11 去12 学13 校14 学15 中16 文17 。18
 * Punctuation rows (9, 18) are absent from `characters`.
 */
const CHINESE_GAP_FIXTURE = [
  { position: 0, character: '我', practiceStatus: 'NOT_STARTED', strokeDataStatus: 'AVAILABLE' },
  { position: 1, character: '每', practiceStatus: 'NOT_STARTED', strokeDataStatus: 'AVAILABLE' },
  { position: 2, character: '天', practiceStatus: 'NOT_STARTED', strokeDataStatus: 'AVAILABLE' },
  { position: 3, character: '早', practiceStatus: 'NOT_STARTED', strokeDataStatus: 'AVAILABLE' },
  { position: 4, character: '上', practiceStatus: 'NOT_STARTED', strokeDataStatus: 'AVAILABLE' },
  { position: 5, character: '七', practiceStatus: 'NOT_STARTED', strokeDataStatus: 'AVAILABLE' },
  { position: 6, character: '点', practiceStatus: 'NOT_STARTED', strokeDataStatus: 'AVAILABLE' },
  { position: 7, character: '起', practiceStatus: 'NOT_STARTED', strokeDataStatus: 'AVAILABLE' },
  { position: 8, character: '床', practiceStatus: 'NOT_STARTED', strokeDataStatus: 'AVAILABLE' },
  // position 9 = ， (punctuation, no row)
  { position: 10, character: '然', practiceStatus: 'NOT_STARTED', strokeDataStatus: 'AVAILABLE' },
  { position: 11, character: '后', practiceStatus: 'NOT_STARTED', strokeDataStatus: 'AVAILABLE' },
  { position: 12, character: '去', practiceStatus: 'NOT_STARTED', strokeDataStatus: 'AVAILABLE' },
  { position: 13, character: '学', practiceStatus: 'NOT_STARTED', strokeDataStatus: 'AVAILABLE' },
  { position: 14, character: '校', practiceStatus: 'NOT_STARTED', strokeDataStatus: 'AVAILABLE' },
  { position: 15, character: '学', practiceStatus: 'NOT_STARTED', strokeDataStatus: 'AVAILABLE' },
  { position: 16, character: '中', practiceStatus: 'NOT_STARTED', strokeDataStatus: 'AVAILABLE' },
  { position: 17, character: '文', practiceStatus: 'NOT_STARTED', strokeDataStatus: 'AVAILABLE' },
  // position 18 = 。 (punctuation, no row)
];

describe('buildCharacterSequence', () => {
  it('marks isCurrent by char.position, not array index (punctuation gap)', () => {
    // Array index of the row with position 10 is 9 — the old `idx === currentPosition`
    // check would highlight "后" (index 10) instead of "然" (position 10).
    const sequence = buildCharacterSequence(CHINESE_GAP_FIXTURE, 10, 'sess-1');

    const current = sequence.filter((item) => item.isCurrent);
    expect(current).toHaveLength(1);
    expect(current[0]?.character).toBe('然');
    expect(current[0]?.position).toBe(10);

    // Exactly one chip carries aria-current semantics downstream.
    expect(sequence.filter((item) => item.isCurrent)).toEqual([
      expect.objectContaining({ position: 10, character: '然', isCurrent: true }),
    ]);
  });

  it('highlights the first and last practiceable rows correctly across gaps', () => {
    const first = buildCharacterSequence(CHINESE_GAP_FIXTURE, 0, 's');
    expect(first.filter((i) => i.isCurrent).map((i) => i.character)).toEqual(['我']);

    const last = buildCharacterSequence(CHINESE_GAP_FIXTURE, 17, 's');
    expect(last.filter((i) => i.isCurrent).map((i) => i.character)).toEqual(['文']);
  });

  it('builds hrefs from char.position so links cross the punctuation gap', () => {
    const sequence = buildCharacterSequence(CHINESE_GAP_FIXTURE, 8, 'sess-xyz');
    const afterGap = sequence.find((item) => item.position === 10);
    expect(afterGap?.href).toBe('/practice/sentence/sess-xyz/character/10');
    // Not the (wrong) dense index 9.
    expect(sequence.find((item) => item.position === 8)?.href).toBe(
      '/practice/sentence/sess-xyz/character/8',
    );
  });

  it('keeps exactly one isCurrent even when positions repeat nowhere', () => {
    const sequence = buildCharacterSequence(CHINESE_GAP_FIXTURE, 15, 's');
    expect(sequence.filter((item) => item.isCurrent)).toHaveLength(1);
    expect(sequence.filter((item) => item.isCurrent)[0]?.character).toBe('学');
  });
});

describe('getCharacterOrdinal', () => {
  it('returns 1-based ordinal within practiceable rows, not position+1', () => {
    // Old code: Position {10+1} of {17} = "11 of 17" — wrong.
    expect(getCharacterOrdinal(CHINESE_GAP_FIXTURE, 10)).toEqual({ ordinal: 10, total: 17 });
    expect(getCharacterOrdinal(CHINESE_GAP_FIXTURE, 0)).toEqual({ ordinal: 1, total: 17 });
    expect(getCharacterOrdinal(CHINESE_GAP_FIXTURE, 17)).toEqual({ ordinal: 17, total: 17 });
  });

  it('never reports an ordinal beyond the practiceable total', () => {
    for (const row of CHINESE_GAP_FIXTURE) {
      const { ordinal, total } = getCharacterOrdinal(CHINESE_GAP_FIXTURE, row.position);
      expect(ordinal).toBeGreaterThanOrEqual(1);
      expect(ordinal).toBeLessThanOrEqual(total);
    }
  });

  it('excludes UNSUPPORTED and missing-stroke rows from the count', () => {
    const withUnsupported = [
      ...CHINESE_GAP_FIXTURE.slice(0, 3),
      {
        position: 10,
        character: '龘',
        practiceStatus: 'UNSUPPORTED',
        strokeDataStatus: 'MISSING',
      },
      ...CHINESE_GAP_FIXTURE.slice(3),
    ];
    // 17 practiceable rows remain (the unsupported one is dropped).
    // Array index of position 10 is 4 in this fixture, but the practiceable
    // list is [0,1,2,3,4,...,8,10,...] so 然 sits at 0-based index 9.
    expect(getCharacterOrdinal(withUnsupported, 10)).toEqual({ ordinal: 10, total: 17 });
  });

  it('falls back to position-based numbering for a non-practiceable current row', () => {
    const rows = [
      { position: 0, character: '你', practiceStatus: 'NOT_STARTED', strokeDataStatus: 'AVAILABLE' },
      { position: 1, character: '龘', practiceStatus: 'UNSUPPORTED', strokeDataStatus: 'MISSING' },
    ];
    expect(getCharacterOrdinal(rows, 1)).toEqual({ ordinal: 2, total: 1 });
  });
});

describe('isPracticeableCharacter', () => {
  it('accepts AVAILABLE non-unsupported rows', () => {
    expect(
      isPracticeableCharacter({
        position: 0,
        practiceStatus: 'NOT_STARTED',
        strokeDataStatus: 'AVAILABLE',
      }),
    ).toBe(true);
    expect(
      isPracticeableCharacter({
        position: 0,
        practiceStatus: 'COMPLETED',
        strokeDataStatus: 'AVAILABLE',
      }),
    ).toBe(true);
  });

  it('rejects UNSUPPORTED rows and rows without stroke data', () => {
    expect(
      isPracticeableCharacter({
        position: 0,
        practiceStatus: 'UNSUPPORTED',
        strokeDataStatus: 'AVAILABLE',
      }),
    ).toBe(false);
    expect(
      isPracticeableCharacter({
        position: 0,
        practiceStatus: 'NOT_STARTED',
        strokeDataStatus: 'MISSING',
      }),
    ).toBe(false);
  });
});
