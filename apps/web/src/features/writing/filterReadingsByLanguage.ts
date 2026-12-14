import type { CharacterReading } from '@kanjihanzi/shared';

/**
 * Filter readings by language/script variant for display in character info panel.
 *
 * Japanese Kanji: show Onyomi (音読み) and Kunyomi (訓読み)
 * Chinese Hanzi: show Pinyin (拼音)
 * Kana (Hiragana/Katakana): show romaji or kana itself
 */
export function filterReadingsByLanguage(
  readings: CharacterReading[],
  language: 'JAPANESE' | 'CHINESE',
  scriptVariant?: 'JAPANESE_KANJI' | 'CHINESE_SIMPLIFIED' | 'CHINESE_TRADITIONAL' | 'HIRAGANA' | 'KATAKANA'
): {
  primary: CharacterReading[];
  secondary: CharacterReading[];
} {
  if (!readings || readings.length === 0) {
    return { primary: [], secondary: [] };
  }

  // Kana: just return all readings (typically just the kana itself)
  if (scriptVariant === 'HIRAGANA' || scriptVariant === 'KATAKANA') {
    return { primary: readings, secondary: [] };
  }

  if (language === 'JAPANESE') {
    // Japanese Kanji: Onyomi (ONYOMI) primary, Kunyomi (KUNYOMI) secondary
    const onyomi = readings.filter((r) => r.type === 'ONYOMI');
    const kunyomi = readings.filter((r) => r.type === 'KUNYOMI');
    const other = readings.filter((r) => r.type !== 'ONYOMI' && r.type !== 'KUNYOMI');

    return {
      primary: onyomi.length > 0 ? onyomi : other,
      secondary: kunyomi,
    };
  }

  if (language === 'CHINESE') {
    // Chinese: Pinyin (PINYIN) primary, others secondary
    const pinyin = readings.filter((r) => r.type === 'PINYIN');
    const other = readings.filter((r) => r.type !== 'PINYIN');

    return {
      primary: pinyin.length > 0 ? pinyin : other,
      secondary: other,
    };
  }

  // Fallback: all primary
  return { primary: readings, secondary: [] };
}
