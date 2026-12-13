import { describe, it, expect } from 'vitest';
import { parseInternalSeedJson } from '../import/adapters/internal-seed';

describe('parseInternalSeedJson', () => {
  it('parses valid seed JSON', () => {
    const content = JSON.stringify([
      {
        id: 'char-1',
        unicode: 'U+65E5',
        languageCode: 'ja',
        scriptVariant: 'JAPANESE_KANJI',
        glyph: '日',
        strokeCount: 4,
        writingStandard: 'JIS',
        strokes: [
          {
            index: 0,
            centerline: [
              { x: 10, y: 20 },
              { x: 90, y: 20 },
            ],
            startAnchor: { x: 10, y: 20 },
            endAnchor: { x: 90, y: 20 },
            directionVerified: true,
          },
        ],
      },
    ]);
    const result = parseInternalSeedJson(content);
    expect(result.records).toHaveLength(1);
    expect(result.warnings).toHaveLength(0);
  });

  it('parses single object as one record', () => {
    const content = JSON.stringify({
      id: 'char-1',
      unicode: 'U+65E5',
      languageCode: 'ja',
      scriptVariant: 'JAPANESE_KANJI',
      glyph: '日',
      strokeCount: 4,
      writingStandard: 'JIS',
      strokes: [],
    });
    const result = parseInternalSeedJson(content);
    expect(result.records).toHaveLength(1);
  });

  it('handles byte array input', () => {
    const content = new TextEncoder().encode(
      JSON.stringify([
        {
          id: 'char-1',
          unicode: 'U+65E5',
          languageCode: 'ja',
          scriptVariant: 'JAPANESE_KANJI',
          glyph: '日',
          strokeCount: 4,
          writingStandard: 'JIS',
          strokes: [],
        },
      ]),
    );
    const result = parseInternalSeedJson(content);
    expect(result.records).toHaveLength(1);
  });
});
