import { describe, it, expect } from 'vitest';
import { writePreviewAsset } from '../import/write';

describe('writePreviewAsset', () => {
  const record = {
    identity: {
      characterId: 'char-1',
      languageCode: 'ja' as const,
      language: 'ja' as const,
      scriptVariant: 'JAPANESE_KANJI' as const,
      unicode: 'U+65E5',
      glyph: '日',
      writingStandard: 'JIS',
    },
    coordinateSystem: { width: 109, height: 109 },
    datasetVersion: '2026.01',
    strokeCount: 1,
    strokes: [
      {
        index: 0,
        centerline: [
          { x: 0.1, y: 0.2 },
          { x: 0.8, y: 0.2 },
        ],
        startAnchor: { x: 0.1, y: 0.2 },
        endAnchor: { x: 0.8, y: 0.2 },
        directionVerified: true,
        qualityStatus: 'VERIFIED' as const,
      },
    ],
  };

  it('writes asset file and returns path', async () => {
    const result = await writePreviewAsset(record, '/tmp/stroke-test');
    expect(result.assetPath).toContain('strokes/JAPANESE_KANJI/char-1/2026.01/');
    expect(result.assetPath).toMatch(/\.json$/);
    expect(result.checksum).toMatch(/^sha256:/);
  });

  it('creates directory structure', async () => {
    const result = await writePreviewAsset(record, '/tmp/stroke-test-2');
    const fs = await import('fs');
    expect(fs.existsSync(result.assetPath)).toBe(true);
  });
});
