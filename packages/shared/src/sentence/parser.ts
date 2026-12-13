/**
 * Unicode sentence parser for Sentence-to-Handwriting.
 *
 * Splits input into per-grapheme tokens with a stable position and a
 * linguistic classification used to decide what can be practiced.
 *
 * - NFC-normalizes the input first.
 * - Uses Intl.Segmenter (grapheme granularity) when available, falling back
 *   to Array.from (code points) otherwise.
 * - Never uses String.split(""), which splits surrogate pairs.
 */

import type {
  CharacterToken,
  CharacterTokenType,
  SentenceAnalysisResult,
  SentencePracticeLanguage,
} from '../sentence-practice';

/** Han ideographs are KANJI in Japanese and HANZI in Chinese. */
function classifyHan(language: SentencePracticeLanguage): CharacterTokenType {
  return language === 'ja' ? 'KANJI' : 'HANZI';
}

// Unicode property escapes (ES2018). Supported by Node >= 10 / all modern
// browsers; kept as module-level RegExp for reuse and JIT friendliness.
const WHITESPACE_RE = /^\s$/u;
const DIGIT_RE = /^\p{Nd}$/u;
const LATIN_RE = /^\p{Script=Latin}$/u;
const HIRAGANA_RE = /^\p{Script=Hiragana}$/u;
const KATAKANA_RE = /^\p{Script=Katakana}$/u;
const HAN_RE = /^\p{Script=Han}$/u;
// General punctuation (includes ASCII, CJK fullwidth and typographic marks).
const PUNCTUATION_RE = /^\p{P}$/u;
// Extended pictographic covers emoji and pictographs (supplementary planes).
const EMOJI_RE = /^\p{Extended_Pictographic}$/u;

/**
 * Classify a single Unicode code point.
 *
 * @param codePoint numeric code point (e.g. 0x65E5 for 日)
 * @param language track used to disambiguate Han ideographs (KANJI vs HANZI)
 */
export function classifyCodePoint(
  codePoint: number,
  language: SentencePracticeLanguage,
): CharacterTokenType {
  // Reject invalid scalar values (lone surrogates, out of range).
  if (
    !Number.isInteger(codePoint) ||
    codePoint < 0 ||
    codePoint > 0x10ffff ||
    (codePoint >= 0xd800 && codePoint <= 0xdfff)
  ) {
    return 'OTHER';
  }

  const char = String.fromCodePoint(codePoint);

  if (WHITESPACE_RE.test(char)) return 'WHITESPACE';
  if (DIGIT_RE.test(char)) return 'NUMBER';
  if (EMOJI_RE.test(char)) return 'OTHER';
  if (HIRAGANA_RE.test(char)) return 'HIRAGANA';
  if (KATAKANA_RE.test(char)) return 'KATAKANA';
  if (HAN_RE.test(char)) return classifyHan(language);
  if (LATIN_RE.test(char)) return 'LATIN';
  if (PUNCTUATION_RE.test(char)) return 'PUNCTUATION';
  return 'OTHER';
}

/** Classify a full grapheme (may be multiple code points, e.g. emoji ZWJ). */
function classifyGrapheme(
  grapheme: string,
  language: SentencePracticeLanguage,
): CharacterTokenType {
  const codePoints = Array.from(grapheme, (c) => c.codePointAt(0) ?? 0);

  // Multi-code-point graphemes: decide from the first code point, but any
  // emoji component (ZWJ sequences, keycaps, flags) is OTHER.
  if (codePoints.length > 1 && codePoints.some((cp) => EMOJI_RE.test(String.fromCodePoint(cp)))) {
    return 'OTHER';
  }

  return classifyCodePoint(codePoints[0] ?? 0, language);
}

/**
 * Segment text into graphemes using Intl.Segmenter when available.
 * Falls back to Array.from (code points) for environments without it.
 */
function segmentGraphemes(text: string): string[] {
  const SegmenterCtor = (Intl as { Segmenter?: new (...args: unknown[]) => unknown }).Segmenter;
  if (typeof SegmenterCtor === 'function') {
    const segmenter = new SegmenterCtor(undefined, { granularity: 'grapheme' });
    const segments = (
      segmenter as {
        segment: (input: string) => Iterable<{ segment: string }>;
      }
    ).segment(text);
    return Array.from(segments, (s) => s.segment);
  }
  return Array.from(text);
}

/**
 * Parse a sentence into ordered grapheme tokens.
 *
 * Positions are zero-based and stable: repeated characters each get their own
 * position. The returned `normalized` string is NFC-normalized input; token
 * offsets refer to it.
 */
export function parseSentence(
  text: string,
  language: SentencePracticeLanguage,
): SentenceAnalysisResult {
  const normalized = text.normalize('NFC');
  const graphemes = segmentGraphemes(normalized);

  const tokens: CharacterToken[] = [];
  let offset = 0;

  for (const character of graphemes) {
    const codePoints = Array.from(character, (c) => c.codePointAt(0) ?? 0);
    tokens.push({
      position: tokens.length,
      character,
      type: classifyGrapheme(character, language),
      codePoints,
      start: offset,
      end: offset + character.length,
    });
    offset += character.length;
  }

  return { tokens, normalized };
}
