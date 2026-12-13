import { describe, it, expect } from 'vitest';
import { KanjiVGAdapter } from '../import/adapters/kanjivg.adapter';

describe('KanjiVGAdapter', () => {
  const adapter = new KanjiVGAdapter();

  it('has correct name and formatId', () => {
    expect(adapter.name).toBe('KanjiVG XML (stub)');
    expect(adapter.formatId).toBe('kanjivg-xml');
  });

  it('parses a single KanjiVG stub record', () => {
    const content = JSON.stringify({
      codepoint: '65e5',
      strokeCount: 4,
      strokes: [
        { number: 0, path: 'M 10 20 L 90 20' },
        { number: 1, path: 'M 10 50 L 90 50' },
        { number: 2, path: 'M 50 10 L 50 90' },
        { number: 3, path: 'M 10 80 L 90 80' },
      ],
    });

    const result = adapter.parse(content);

    expect(result.records).toHaveLength(1);
    expect(result.warnings).toHaveLength(0);

    const record = result.records[0]!;
    expect(record.identity.unicode).toBe('日');
    expect(record.identity.language).toBe('ja');
    expect(record.identity.scriptVariant).toBe('JAPANESE_KANJI');
    expect(record.coordinateSystem).toEqual({ width: 109, height: 109 });
    expect(record.strokeCount).toBe(4);
    expect(record.strokes).toHaveLength(4);
    expect(record.strokes[0]!.index).toBe(0);
    expect(record.strokes[0]!.outlinePath).toBe('M 10 20 L 90 20');
    // Direction is not verified in KanjiVG stub
    expect(record.strokes[0]!.directionVerified).toBe(false);
  });

  it('parses an array of records', () => {
    const content = JSON.stringify([
      {
        codepoint: '65e5',
        strokeCount: 4,
        strokes: [{ number: 0, path: 'M 10 20 L 90 20' }],
      },
      {
        codepoint: '6708',
        strokeCount: 4,
        strokes: [{ number: 0, path: 'M 10 20 L 90 20' }],
      },
    ]);

    const result = adapter.parse(content);
    expect(result.records).toHaveLength(2);
    expect(result.records[0]!.identity.unicode).toBe('日');
    expect(result.records[1]!.identity.unicode).toBe('月');
  });

  it('warns on records that do not match schema', () => {
    const content = JSON.stringify([
      { codepoint: '65e5', strokeCount: 4, strokes: [] },
      { invalid: true },
    ]);

    const result = adapter.parse(content);
    expect(result.records).toHaveLength(1);
    expect(result.warnings).toHaveLength(1);
  });

  it('throws on invalid content', () => {
    expect(() => adapter.parse('{invalid')).toThrow('failed to parse content');
  });

  it('uses default viewBox 109x109 when not specified', () => {
    const content = JSON.stringify({
      codepoint: '65e5',
      strokeCount: 1,
      strokes: [{ number: 0, path: 'M 10 20 L 90 20' }],
    });

    const result = adapter.parse(content);
    const record = result.records[0]!;
    expect(record.coordinateSystem).toEqual({ width: 109, height: 109 });
  });

  it('uses custom viewBox when provided', () => {
    const content = JSON.stringify({
      codepoint: '65e5',
      strokeCount: 1,
      strokes: [
        {
          number: 0,
          path: 'M 10 20 L 90 20',
          viewBox: { width: 200, height: 200 },
        },
      ],
    });

    const result = adapter.parse(content);
    const record = result.records[0]!;
    expect(record.coordinateSystem).toEqual({ width: 200, height: 200 });
  });
});
