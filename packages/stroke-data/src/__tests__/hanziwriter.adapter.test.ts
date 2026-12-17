import { describe, it, expect } from 'vitest';
import { readFileSync } from 'node:fs';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
import {
  HanziWriterAdapter,
  HANZI_WRITER_GRID,
  HANZI_WRITER_DATASET_VERSION,
} from '../import/adapters/hanziwriter.adapter';

const __dirname = dirname(fileURLToPath(import.meta.url));
const HW_DIR = join(__dirname, '..', '..', 'sources', 'hanziwriter');

describe('HanziWriterAdapter', () => {
  const adapter = new HanziWriterAdapter();

  it('has correct name and formatId', () => {
    expect(adapter.name).toBe('Hanzi Writer data (Make Me A Hanzi)');
    expect(adapter.formatId).toBe('hanzi-writer-json');
  });

  it('exports the Make Me A Hanzi grid dimensions', () => {
    expect(HANZI_WRITER_GRID).toEqual({ width: 1024, height: 1024 });
  });

  it('exports the default dataset version', () => {
    expect(HANZI_WRITER_DATASET_VERSION).toBe('hanzi-writer-2.0.1');
  });

  it('skips a minimal record that carries no glyph/unicode identity', () => {
    const content = JSON.stringify({
      strokes: ['M 100 200 L 900 200'],
      medians: [
        [
          [100, 200],
          [500, 200],
          [900, 200],
        ],
      ],
    });
    const result = adapter.parse(content);
    // Identity cannot be derived from a raw hanzi-writer file, and downstream
    // normalizeIdentity() rejects an empty glyph, so the adapter skips it.
    expect(result.records).toHaveLength(0);
    expect(result.warnings.some((w) => w.includes('missing glyph/unicode identity'))).toBe(true);
  });

  it('derives glyph from unicode (and vice versa) when only one is present', () => {
    const content = JSON.stringify({
      strokes: ['M 100 200 L 900 200'],
      medians: [
        [
          [100, 200],
          [500, 200],
          [900, 200],
        ],
      ],
      unicode: 'U+4E00',
    });
    const result = adapter.parse(content);
    expect(result.records).toHaveLength(1);
    const record = result.records[0]!;
    expect(record.identity.unicode).toBe('U+4E00');
    expect(record.identity.glyph).toBe('一');
    expect(record.identity.characterId).toBe('一');
    expect(record.coordinateSystem).toEqual({ width: 1024, height: 1024 });
    expect(record.strokeCount).toBe(1);
    expect(record.strokes).toHaveLength(1);
    expect(record.strokes[0]!.directionVerified).toBe(true);
    expect(record.strokes[0]!.qualityStatus).toBe('REVIEWED');
    // Y-up source coordinates are flipped to Y-down at parse time:
    // y' = 1024 - y (source y=200 → 824).
    expect(record.strokes[0]!.centerline).toEqual([
      { x: 100, y: 824 },
      { x: 500, y: 824 },
      { x: 900, y: 824 },
    ]);
    expect(record.strokes[0]!.outlinePath).toBe('M 100 824 L 900 824');
  });

  it('applies identity defaults from constructor options', () => {
    const optAdapter = new HanziWriterAdapter({
      languageCode: 'zh',
      scriptVariant: 'CHINESE_SIMPLIFIED',
      writingStandard: 'GB_standard',
      glyph: '一',
      unicode: 'U+4E00',
    });
    const content = JSON.stringify({
      strokes: ['M 100 500 L 900 500'],
      medians: [
        [
          [100, 500],
          [900, 500],
        ],
      ],
    });
    const result = optAdapter.parse(content);
    expect(result.records).toHaveLength(1);
    const record = result.records[0]!;
    expect(record.identity.glyph).toBe('一');
    expect(record.identity.unicode).toBe('U+4E00');
    expect(record.identity.languageCode).toBe('zh');
    expect(record.identity.scriptVariant).toBe('CHINESE_SIMPLIFIED');
  });

  it('parses a real hanzi-writer file (U+4E00.json)', () => {
    const content = readFileSync(join(HW_DIR, 'U+4E00.json'), 'utf8');
    const optAdapter = new HanziWriterAdapter({
      glyph: '一',
      unicode: 'U+4E00',
      languageCode: 'zh',
      scriptVariant: 'CHINESE_SIMPLIFIED',
    });
    const result = optAdapter.parse(content);
    expect(result.records).toHaveLength(1);
    const record = result.records[0]!;
    expect(record.strokeCount).toBe(1);
    expect(record.strokes).toHaveLength(1);
    expect(record.strokes[0]!.centerline.length).toBeGreaterThan(2);
    expect(record.strokes[0]!.directionVerified).toBe(true);
    expect(record.strokes[0]!.outlinePath).toBeTruthy();
    // Coordinates are in 1024x1024 grid
    for (const p of record.strokes[0]!.centerline) {
      expect(p.x).toBeGreaterThanOrEqual(0);
      expect(p.x).toBeLessThanOrEqual(1024);
      expect(p.y).toBeGreaterThanOrEqual(0);
      expect(p.y).toBeLessThanOrEqual(1024);
    }
  });

  it('warns when strokes and medians counts mismatch', () => {
    const content = JSON.stringify({
      strokes: ['M 0 0 L 100 100', 'M 0 0 L 100 100'],
      medians: [
        [
          [0, 0],
          [100, 100],
        ],
      ],
    });
    const optAdapter = new HanziWriterAdapter({ glyph: 'x', unicode: 'U+0078' });
    const result = optAdapter.parse(content);
    expect(result.records).toHaveLength(1);
    expect(result.warnings.some((w) => w.includes('length mismatch'))).toBe(true);
  });

  it('rejects empty input', () => {
    expect(() => adapter.parse('')).toThrow('empty input');
  });

  it('rejects invalid JSON', () => {
    expect(() => adapter.parse('{invalid')).toThrow('failed to parse content');
  });

  it('skips records without strokes/medians arrays', () => {
    const content = JSON.stringify({ notAStroke: true });
    const result = adapter.parse(content);
    expect(result.records).toHaveLength(0);
    expect(result.warnings.length).toBeGreaterThan(0);
  });

  it('skips medians with fewer than 2 points', () => {
    const content = JSON.stringify({
      strokes: ['M 0 0 L 100 100'],
      medians: [[[50, 50]]],
    });
    const optAdapter = new HanziWriterAdapter({ glyph: 'x', unicode: 'U+0078' });
    const result = optAdapter.parse(content);
    expect(result.records).toHaveLength(0);
    expect(result.warnings.some((w) => w.includes('fewer than 2 points'))).toBe(true);
  });
});
