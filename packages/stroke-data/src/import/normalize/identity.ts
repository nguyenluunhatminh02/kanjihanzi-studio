/**
 * Identity normalization (PRD section 21.3 step D).
 * Resolves language, script variant, and Unicode into a canonical form.
 */

import type { LanguageCode, ScriptVariant } from '@kanjihanzi/shared';

/** Input accepted by normalizeIdentity. */
export interface IdentityInput {
  /** Language code: "ja" or "zh". */
  languageCode: string;
  /** Script variant string. */
  scriptVariant: string;
  /** Unicode in "U+XXXX", bare hex, or literal character form. */
  unicode: string;
  /** The glyph character itself. */
  glyph: string;
  /** Optional stable character id; derived from glyph when omitted. */
  characterId?: string;
  /** Optional writing standard label. */
  writingStandard?: string;
}

/** Canonical identity produced by normalizeIdentity. */
export interface NormalizedIdentity {
  characterId: string;
  languageCode: LanguageCode;
  /** Alias of languageCode for SourceRecord consumers. */
  language: LanguageCode;
  scriptVariant: ScriptVariant;
  /** Canonical "U+XXXX" form (uppercase hex). */
  unicode: string;
  glyph: string;
  writingStandard: string;
}

const VALID_LANGUAGES: readonly string[] = ['ja', 'zh'];
const VALID_SCRIPT_VARIANTS: readonly string[] = [
  'JAPANESE_KANJI',
  'CHINESE_SIMPLIFIED',
  'CHINESE_TRADITIONAL',
];

/**
 * Normalize Unicode to canonical "U+XXXX" form (uppercase, no leading zeros
 * beyond the minimum needed). Accepts "U+65E5", "65e5", "0x65e5", or a
 * literal character.
 */
export function normalizeUnicodeToken(raw: string): string {
  const trimmed = raw.trim();
  if (trimmed === '') return '';

  // Literal character form (single code point or sequence → take first).
  if (!/^U\+/i.test(trimmed) && !/^[0-9A-Fa-f]{2,6}$/.test(trimmed) && !/^0x/i.test(trimmed)) {
    const first = [...trimmed][0];
    if (first === undefined) return '';
    const code = first.codePointAt(0);
    if (code === undefined) return '';
    return `U+${code.toString(16).toUpperCase().padStart(4, '0')}`;
  }

  let hex: string;
  if (/^U\+/i.test(trimmed)) {
    hex = trimmed.slice(2);
  } else if (/^0x/i.test(trimmed)) {
    hex = trimmed.slice(2);
  } else {
    hex = trimmed;
  }

  if (!/^[0-9A-Fa-f]{1,6}$/.test(hex)) {
    return '';
  }

  const code = Number.parseInt(hex, 16);
  if (!Number.isFinite(code) || code < 0 || code > 0x10ffff) {
    return '';
  }
  if (code >= 0xd800 && code <= 0xdfff) {
    return '';
  }
  return `U+${code.toString(16).toUpperCase().padStart(4, '0')}`;
}

/**
 * Normalize character identity fields.
 * Throws when required fields are missing or invalid (PRD 21.4).
 */
export function normalizeIdentity(input: IdentityInput): NormalizedIdentity {
  const languageRaw = (input.languageCode ?? '').trim();
  if (languageRaw === '') {
    throw new Error('normalizeIdentity: language is required');
  }
  if (!VALID_LANGUAGES.includes(languageRaw)) {
    throw new Error(
      `normalizeIdentity: unsupported language "${languageRaw}" (expected one of ${VALID_LANGUAGES.join(', ')})`,
    );
  }

  const scriptRaw = (input.scriptVariant ?? '').trim();
  if (scriptRaw === '') {
    throw new Error('normalizeIdentity: scriptVariant is required');
  }
  if (!VALID_SCRIPT_VARIANTS.includes(scriptRaw)) {
    throw new Error(
      `normalizeIdentity: unsupported scriptVariant "${scriptRaw}"`,
    );
  }

  const unicodeRaw = (input.unicode ?? '').trim();
  if (unicodeRaw === '') {
    throw new Error('normalizeIdentity: unicode is required');
  }
  const unicode = normalizeUnicodeToken(unicodeRaw);
  if (unicode === '') {
    throw new Error(
      `normalizeIdentity: cannot normalize unicode "${unicodeRaw}"`,
    );
  }

  const glyph = (input.glyph ?? '').trim();
  if (glyph === '') {
    throw new Error('normalizeIdentity: glyph is required');
  }

  const languageCode = languageRaw as LanguageCode;
  const scriptVariant = scriptRaw as ScriptVariant;
  const characterId =
    input.characterId && input.characterId.trim() !== ''
      ? input.characterId.trim()
      : glyph;
  const writingStandard =
    input.writingStandard && input.writingStandard.trim() !== ''
      ? input.writingStandard.trim()
      : 'UNSPECIFIED';

  return {
    characterId,
    languageCode,
    language: languageCode,
    scriptVariant,
    unicode,
    glyph,
    writingStandard,
  };
}
