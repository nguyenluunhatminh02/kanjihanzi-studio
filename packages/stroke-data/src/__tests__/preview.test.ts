import { describe, it, expect } from 'vitest';
import { computeChecksum, buildAssetPath, generatePreviewAsset } from '../import/preview';

describe('computeChecksum', () => {
  it('returns a string starting with sha256:', () => {
    const checksum = computeChecksum({ test: 'data' });
    expect(checksum).toMatch(/^sha256:[0-9a-f]{64}$/);
  });

  it('produces consistent checksums for identical input', () => {
    const a = computeChecksum({ test: 'data' });
    const b = computeChecksum({ test: 'data' });
    expect(a).toBe(b);
  });

  it('produces different checksums for different input', () => {
    const a = computeChecksum({ test: 'data1' });
    const b = computeChecksum({ test: 'data2' });
    expect(a).not.toBe(b);
  });
});

describe('buildAssetPath', () => {
  it('builds correct asset path', () => {
    const path = buildAssetPath('JAPANESE_KANJI', 'char-1', '2026.01', 'sha256:abc');
    expect(path).toBe('strokes/JAPANESE_KANJI/char-1/2026.01/sha256:abc.json');
  });
});

describe('generatePreviewAsset', () => {
  const record = {
    characterId: 'char-1',
    languageCode: 'ja' as const,
    scriptVariant: 'JAPANESE_KANJI' as const,
    unicode: 'U+65E5',
    glyph: '日',
    coordinateSystem: { width: 109, height: 109 },
    writingStandard: 'JIS',
    datasetVersion: '2026.01',
    strokeCount: 4,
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

  it('generates a valid preview asset', () => {
    const asset = generatePreviewAsset(record);
    expect(asset.characterId).toBe('char-1');
    expect(asset.scriptVariant).toBe('JAPANESE_KANJI');
    expect(asset.strokeCount).toBe(4);
    expect(asset.checksum).toMatch(/^sha256:/);
    expect(asset.assetPath).toContain('strokes/JAPANESE_KANJI/char-1/2026.01/');
  });

  it('produces consistent checksum for identical record', () => {
    const a = generatePreviewAsset(record);
    const b = generatePreviewAsset(record);
    expect(a.checksum).toBe(b.checksum);
    expect(a.assetPath).toBe(b.assetPath);
  });
});
