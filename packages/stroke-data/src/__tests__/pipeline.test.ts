import { describe, it, expect } from 'vitest';
import { runImportPipeline } from '../import';
import { InternalSeedAdapter } from '../import/adapters/internal-seed.adapter';

describe('runImportPipeline', () => {
  const adapter = new InternalSeedAdapter();
  const provenance = {
    name: 'Test Dataset',
    sourceUrl: 'https://example.com',
    licenseName: 'MIT',
    licenseUrl: 'https://opensource.org/licenses/MIT',
    copyrightNotice: '(c) Test',
    version: '1.0',
    importedAt: '2026-12-12T00:00:00.000Z',
  };

  it('processes a single valid record', async () => {
    const content = JSON.stringify({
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
        {
          index: 1,
          centerline: [
            { x: 10, y: 50 },
            { x: 90, y: 50 },
          ],
          startAnchor: { x: 10, y: 50 },
          endAnchor: { x: 90, y: 50 },
          directionVerified: true,
        },
        {
          index: 2,
          centerline: [
            { x: 50, y: 10 },
            { x: 50, y: 90 },
          ],
          startAnchor: { x: 50, y: 10 },
          endAnchor: { x: 50, y: 90 },
          directionVerified: true,
        },
        {
          index: 3,
          centerline: [
            { x: 10, y: 80 },
            { x: 90, y: 80 },
          ],
          startAnchor: { x: 10, y: 80 },
          endAnchor: { x: 90, y: 80 },
          directionVerified: true,
        },
      ],
    });

    const result = await runImportPipeline(adapter, provenance, content, '/tmp/pipeline-test');

    expect(result.success).toBe(true);
    expect(result.imported).toHaveLength(1);
    expect(result.errors).toHaveLength(0);
    expect(result.imported[0]!.assetPath).toContain('strokes/JAPANESE_KANJI/');
  });

  it('reports validation errors for invalid records', async () => {
    const content = JSON.stringify({
      id: 'char-1',
      unicode: 'U+65E5',
      languageCode: 'ja',
      scriptVariant: 'JAPANESE_KANJI',
      glyph: '日',
      strokeCount: 5,
      writingStandard: 'JIS',
      strokes: [],
    });

    const result = await runImportPipeline(adapter, provenance, content, '/tmp/pipeline-test-2');

    expect(result.success).toBe(false);
    expect(result.imported).toHaveLength(0);
    expect(result.errors).toHaveLength(1);
    expect(result.errors[0]!.issues.some((i) => i.code === 'STROKE_COUNT_MISMATCH')).toBe(true);
  });

  it('handles parse warnings', async () => {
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
          {
            index: 1,
            centerline: [
              { x: 10, y: 50 },
              { x: 90, y: 50 },
            ],
            startAnchor: { x: 10, y: 50 },
            endAnchor: { x: 90, y: 50 },
            directionVerified: true,
          },
          {
            index: 2,
            centerline: [
              { x: 50, y: 10 },
              { x: 50, y: 90 },
            ],
            startAnchor: { x: 50, y: 10 },
            endAnchor: { x: 50, y: 90 },
            directionVerified: true,
          },
          {
            index: 3,
            centerline: [
              { x: 10, y: 80 },
              { x: 90, y: 80 },
            ],
            startAnchor: { x: 10, y: 80 },
            endAnchor: { x: 90, y: 80 },
            directionVerified: true,
          },
        ],
      },
      { invalid: true },
    ]);

    const result = await runImportPipeline(adapter, provenance, content, '/tmp/pipeline-test-3');

    expect(result.success).toBe(true);
    expect(result.warnings).toHaveLength(1);
  });
});
