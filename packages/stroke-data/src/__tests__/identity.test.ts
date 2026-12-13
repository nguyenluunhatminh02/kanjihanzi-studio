import { describe, it, expect } from 'vitest';
import { normalizeIdentity } from '../import/normalize/identity';

describe('normalizeIdentity', () => {
  it('normalizes unicode from U+ form', () => {
    const result = normalizeIdentity({
      languageCode: 'ja',
      scriptVariant: 'JAPANESE_KANJI',
      unicode: 'U+65E5',
      glyph: '日',
    });
    expect(result.unicode).toBe('U+65E5');
    expect(result.glyph).toBe('日');
  });

  it('normalizes unicode from hex string', () => {
    const result = normalizeIdentity({
      languageCode: 'ja',
      scriptVariant: 'JAPANESE_KANJI',
      unicode: '65e5',
      glyph: '日',
    });
    expect(result.unicode).toBe('U+65E5');
  });

  it('throws on missing language', () => {
    expect(() =>
      normalizeIdentity({
        languageCode: '',
        scriptVariant: 'JAPANESE_KANJI',
        unicode: 'U+65E5',
        glyph: '日',
      }),
    ).toThrow('language');
  });

  it('throws on missing scriptVariant', () => {
    expect(() =>
      normalizeIdentity({
        languageCode: 'ja',
        scriptVariant: '',
        unicode: 'U+65E5',
        glyph: '日',
      }),
    ).toThrow('scriptVariant');
  });

  it('throws on missing unicode', () => {
    expect(() =>
      normalizeIdentity({
        languageCode: 'ja',
        scriptVariant: 'JAPANESE_KANJI',
        unicode: '',
        glyph: '日',
      }),
    ).toThrow('unicode');
  });

  it('throws on missing glyph', () => {
    expect(() =>
      normalizeIdentity({
        languageCode: 'ja',
        scriptVariant: 'JAPANESE_KANJI',
        unicode: 'U+65E5',
        glyph: '',
      }),
    ).toThrow('glyph');
  });
});
