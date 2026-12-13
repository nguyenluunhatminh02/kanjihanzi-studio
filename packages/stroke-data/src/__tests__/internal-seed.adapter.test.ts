import { describe, it, expect } from 'vitest';
import { InternalSeedAdapter } from '../import/adapters/internal-seed.adapter';

describe('InternalSeedAdapter', () => {
  const adapter = new InternalSeedAdapter();

  it('has correct name and formatId', () => {
    expect(adapter.name).toBe('Internal Seed JSON');
    expect(adapter.formatId).toBe('internal-seed');
  });

  it('parses a single valid record', () => {
    const content = JSON.stringify({
      unicode: 'U+65E5',
      language: 'ja',
      scriptVariant: 'JAPANESE_KANJI',
      coordinateSystem: { width: 109, height: 109 },
      strokeCount: 4,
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
          outlinePath: 'M 10 80 L 90 80',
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

    const result = adapter.parse(content);

    expect(result.records).toHaveLength(1);
    expect(result.warnings).toHaveLength(0);

    const record = result.records[0]!;
    expect(record.identity.unicode).toBe('U+65E5');
    expect(record.identity.language).toBe('ja');
    expect(record.identity.scriptVariant).toBe('JAPANESE_KANJI');
    expect(record.coordinateSystem).toEqual({ width: 109, height: 109 });
    expect(record.strokeCount).toBe(4);
    expect(record.strokes).toHaveLength(4);
    expect(record.strokes[0]!.index).toBe(0);
    expect(record.strokes[3]!.outlinePath).toBe('M 10 80 L 90 80');
  });

  it('parses an array of records', () => {
    const content = JSON.stringify([
      {
        unicode: '日',
        coordinateSystem: { width: 109, height: 109 },
        strokeCount: 4,
        strokes: [
          {
            index: 0,
            centerline: [{ x: 10, y: 20 }],
            startAnchor: { x: 10, y: 20 },
            endAnchor: { x: 90, y: 20 },
            directionVerified: true,
          },
        ],
      },
      {
        unicode: '月',
        coordinateSystem: { width: 109, height: 109 },
        strokeCount: 4,
        strokes: [
          {
            index: 0,
            centerline: [{ x: 10, y: 20 }],
            startAnchor: { x: 10, y: 20 },
            endAnchor: { x: 90, y: 20 },
            directionVerified: false,
          },
        ],
      },
    ]);

    const result = adapter.parse(content);
    expect(result.records).toHaveLength(2);
    expect(result.records[0]!.identity.unicode).toBe('日');
    expect(result.records[1]!.identity.unicode).toBe('月');
  });

  it('warns on records that do not match schema', () => {
    const content = JSON.stringify([
      { unicode: '日', coordinateSystem: { width: 109, height: 109 }, strokeCount: 4, strokes: [] },
      { invalid: true },
    ]);

    const result = adapter.parse(content);
    expect(result.records).toHaveLength(1);
    expect(result.warnings).toHaveLength(1);
    expect(result.warnings[0]).toContain('index 1');
  });

  it('throws on invalid JSON', () => {
    expect(() => adapter.parse('{invalid')).toThrow('failed to parse JSON');
  });

  it('handles Uint8Array input', () => {
    const content = JSON.stringify({
      unicode: 'U+65E5',
      coordinateSystem: { width: 109, height: 109 },
      strokeCount: 1,
      strokes: [
        {
          index: 0,
          centerline: [{ x: 10, y: 20 }],
          startAnchor: { x: 10, y: 20 },
          endAnchor: { x: 90, y: 20 },
          directionVerified: true,
        },
      ],
    });

    const encoder = new TextEncoder();
    const result = adapter.parse(encoder.encode(content));
    expect(result.records).toHaveLength(1);
  });

  it('warns on zero-dimension coordinate system', () => {
    const content = JSON.stringify({
      unicode: '日',
      coordinateSystem: { width: 0, height: 109 },
      strokeCount: 1,
      strokes: [],
    });

    const result = adapter.parse(content);
    expect(result.warnings).toHaveLength(1);
    expect(result.warnings[0]).toContain('zero dimensions');
  });
});
