import type { ContentStatus, ScriptVariant } from '@kanjihanzi/shared';

/** Human-readable labels for admin dropdowns and badges. */
export const SCRIPT_VARIANT_LABELS: Record<ScriptVariant, string> = {
  JAPANESE_KANJI: 'Japanese Kanji',
  CHINESE_SIMPLIFIED: 'Chinese Simplified',
  CHINESE_TRADITIONAL: 'Chinese Traditional',
  HIRAGANA: 'Hiragana',
  KATAKANA: 'Katakana',
};

export const LANGUAGE_LABELS: Record<'ja' | 'zh', string> = {
  ja: 'Japanese',
  zh: 'Chinese',
};

export const READING_TYPE_LABELS: Record<string, string> = {
  ONYOMI: 'Onyomi',
  KUNYOMI: 'Kunyomi',
  PINYIN: 'Pinyin',
  ZHUYIN: 'Zhuyin',
  OTHER: 'Other',
};

/** Badge variant for a content status. */
export function statusBadgeVariant(
  status: ContentStatus,
): 'success' | 'warning' | 'secondary' | 'outline' {
  switch (status) {
    case 'PUBLISHED':
      return 'success';
    case 'DRAFT':
      return 'warning';
    case 'ARCHIVED':
      return 'secondary';
    default:
      return 'outline';
  }
}

/** Reading types recommended for a language track. */
export function readingTypesForLanguage(
  language: 'ja' | 'zh',
): Array<'ONYOMI' | 'KUNYOMI' | 'PINYIN' | 'ZHUYIN' | 'OTHER'> {
  return language === 'ja' ? ['ONYOMI', 'KUNYOMI', 'OTHER'] : ['PINYIN', 'ZHUYIN', 'OTHER'];
}

/** Default script variant when the language track changes. */
export function defaultScriptForLanguage(language: 'ja' | 'zh'): ScriptVariant {
  return language === 'ja' ? 'JAPANESE_KANJI' : 'CHINESE_SIMPLIFIED';
}

/**
 * Build a seed-style unicode sequence (e.g. "U+65E5") from a glyph.
 * Multi-code-point graphs join each segment with a space.
 */
export function glyphToUnicodeSequence(glyph: string): string {
  const points = Array.from(glyph);
  if (points.length === 0) return '';
  return points
    .map((ch) => {
      const code = ch.codePointAt(0);
      if (code === undefined) return '';
      return `U+${code.toString(16).toUpperCase().padStart(4, '0')}`;
    })
    .filter(Boolean)
    .join(' ');
}
