/**
 * Unit tests for the sentence Unicode parser (Sentence-to-Handwriting).
 */

import { describe, expect, it } from 'vitest';
import { classifyCodePoint, parseSentence } from './parser';
import { analyzeSentenceRequestSchema } from '../schemas/sentence-practice.schema';

describe('classifyCodePoint', () => {
  it('classifies Han ideographs by language', () => {
    expect(classifyCodePoint(0x65e5, 'ja')).toBe('KANJI'); // 日
    expect(classifyCodePoint(0x65e5, 'zh')).toBe('HANZI');
    expect(classifyCodePoint(0x4e2d, 'zh')).toBe('HANZI'); // 中
  });

  it('classifies kana scripts', () => {
    expect(classifyCodePoint(0x3042, 'ja')).toBe('HIRAGANA'); // あ
    expect(classifyCodePoint(0x30a2, 'ja')).toBe('KATAKANA'); // ア
  });

  it('classifies digits, latin, punctuation and whitespace', () => {
    expect(classifyCodePoint(0x31, 'en' as never)).toBe('NUMBER'); // '1'
    expect(classifyCodePoint(0x41, 'en' as never)).toBe('LATIN'); // 'A'
    expect(classifyCodePoint(0x3002, 'zh')).toBe('PUNCTUATION'); // 。
    expect(classifyCodePoint(0x20, 'ja')).toBe('WHITESPACE');
    expect(classifyCodePoint(0x3000, 'ja')).toBe('WHITESPACE'); // ideographic space
  });

  it('classifies emoji and invalid code points as OTHER', () => {
    expect(classifyCodePoint(0x1f600, 'ja')).toBe('OTHER'); // 😀
    expect(classifyCodePoint(0xd800, 'ja')).toBe('OTHER'); // lone surrogate
    expect(classifyCodePoint(-1, 'ja')).toBe('OTHER');
    expect(classifyCodePoint(0x110000, 'ja')).toBe('OTHER');
  });
});

describe('parseSentence', () => {
  it('returns empty tokens for empty input', () => {
    const result = parseSentence('', 'zh');
    expect(result.tokens).toEqual([]);
    expect(result.normalized).toBe('');
  });

  it('parses Chinese with punctuation', () => {
    const { tokens, normalized } = parseSentence('你好，世界。', 'zh');
    expect(normalized).toBe('你好，世界。');
    expect(tokens.map((t) => t.character)).toEqual(['你', '好', '，', '世', '界', '。']);
    expect(tokens.map((t) => t.type)).toEqual([
      'HANZI',
      'HANZI',
      'PUNCTUATION',
      'HANZI',
      'HANZI',
      'PUNCTUATION',
    ]);
    expect(tokens.map((t) => t.position)).toEqual([0, 1, 2, 3, 4, 5]);
  });

  it('parses Japanese with kanji and kana', () => {
    const { tokens } = parseSentence('私は学生です。', 'ja');
    expect(tokens.map((t) => t.character)).toEqual(['私', 'は', '学', '生', 'で', 'す', '。']);
    expect(tokens.map((t) => t.type)).toEqual([
      'KANJI',
      'HIRAGANA',
      'KANJI',
      'KANJI',
      'HIRAGANA',
      'HIRAGANA',
      'PUNCTUATION',
    ]);
  });

  it('classifies simplified Chinese characters as HANZI', () => {
    const { tokens } = parseSentence('爱', 'zh');
    expect(tokens).toHaveLength(1);
    expect(tokens[0]?.type).toBe('HANZI');
    expect(tokens[0]?.character).toBe('爱');
  });

  it('keeps repeated characters as separate positions', () => {
    const { tokens } = parseSentence('的的的', 'zh');
    expect(tokens).toHaveLength(3);
    expect(tokens.map((t) => t.position)).toEqual([0, 1, 2]);
    expect(tokens.every((t) => t.character === '的')).toBe(true);
  });

  it('preserves whitespace as its own tokens', () => {
    const { tokens, normalized } = parseSentence('a b\tc', 'zh');
    expect(normalized).toBe('a b\tc');
    expect(tokens.map((t) => t.type)).toEqual([
      'LATIN',
      'WHITESPACE',
      'LATIN',
      'WHITESPACE',
      'LATIN',
    ]);
    expect(tokens.map((t) => t.character)).toEqual(['a', ' ', 'b', '\t', 'c']);
  });

  it('handles emoji and supplementary-plane characters', () => {
    const { tokens } = parseSentence('😀汉', 'zh');
    expect(tokens).toHaveLength(2);
    expect(tokens[0]?.type).toBe('OTHER');
    expect(tokens[0]?.character).toBe('😀');
    // Surrogate pair must not be split.
    expect(tokens[0]?.codePoints).toEqual([0x1f600]);
    expect(tokens[1]?.type).toBe('HANZI');
    expect(tokens[1]?.codePoints).toEqual([0x6c49]);
  });

  it('normalizes decomposed input to NFC', () => {
    const decomposed = 'が'; // が (hiragana) + combining voiced mark
    const { tokens, normalized } = parseSentence(decomposed, 'ja');
    expect(normalized).toBe('が');
    expect(tokens).toHaveLength(1);
    expect(tokens[0]?.character).toBe('が');
    expect(tokens[0]?.type).toBe('HIRAGANA');
  });

  it('tracks start/end offsets against the normalized string', () => {
    const { tokens, normalized } = parseSentence('日本語', 'ja');
    expect(tokens.map((t) => [t.start, t.end])).toEqual([
      [0, 1],
      [1, 2],
      [2, 3],
    ]);
    expect(normalized.slice(tokens[1]!.start, tokens[1]!.end)).toBe('本');
  });

  it('parses a 2000-character input without truncation', () => {
    const text = '汉'.repeat(2000);
    const { tokens } = parseSentence(text, 'zh');
    expect(tokens).toHaveLength(2000);
    expect(tokens[1999]?.position).toBe(1999);
    expect(tokens[1999]?.type).toBe('HANZI');
  });

  it('parses a 2001-character input (over analyze limit) without failing', () => {
    const text = 'あ'.repeat(2001);
    const { tokens } = parseSentence(text, 'ja');
    expect(tokens).toHaveLength(2001);
    expect(tokens.every((t) => t.type === 'HIRAGANA')).toBe(true);
  });
});

describe('analyzeSentenceRequestSchema', () => {
  it('accepts a valid analyze request', () => {
    const parsed = analyzeSentenceRequestSchema.safeParse({
      text: '你好，世界。',
      language: 'zh',
      scriptVariant: 'CHINESE_SIMPLIFIED',
    });
    expect(parsed.success).toBe(true);
  });

  it('rejects empty text', () => {
    const parsed = analyzeSentenceRequestSchema.safeParse({
      text: '',
      language: 'ja',
      scriptVariant: 'JAPANESE_KANJI',
    });
    expect(parsed.success).toBe(false);
  });

  it('rejects text longer than 2000 characters', () => {
    const parsed = analyzeSentenceRequestSchema.safeParse({
      text: '汉'.repeat(2001),
      language: 'zh',
      scriptVariant: 'CHINESE_SIMPLIFIED',
    });
    expect(parsed.success).toBe(false);
  });

  it('accepts text of exactly 2000 characters', () => {
    const parsed = analyzeSentenceRequestSchema.safeParse({
      text: '汉'.repeat(2000),
      language: 'zh',
      scriptVariant: 'CHINESE_SIMPLIFIED',
    });
    expect(parsed.success).toBe(true);
  });

  it('rejects unknown language and scriptVariant', () => {
    expect(
      analyzeSentenceRequestSchema.safeParse({
        text: 'hi',
        language: 'ko',
        scriptVariant: 'JAPANESE_KANJI',
      }).success,
    ).toBe(false);
    expect(
      analyzeSentenceRequestSchema.safeParse({
        text: 'hi',
        language: 'ja',
        scriptVariant: 'CHINESE_SIMPLIFIED',
      }).success,
    ).toBe(false);
  });
});
