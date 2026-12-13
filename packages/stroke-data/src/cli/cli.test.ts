/**
 * Unit tests for stroke data validation CLI (PRD 21.4).
 * Reads seed data via relative path from this test file.
 */

import { describe, it, expect } from 'vitest';
import { readFile } from 'node:fs/promises';
import { fileURLToPath } from 'node:url';
import { dirname, join } from 'node:path';
import type { CharacterStrokeData } from '@kanjihanzi/shared';
import { validateStrokeAsset } from './validator';
import { renderStrokePreview } from './preview';

interface StrokeAsset extends CharacterStrokeData {
  glyph: string;
  unicodeSequence: string;
  source?: {
    name: string;
    url?: string;
    license?: string;
    notes?: string;
  };
}

// Resolve seed data path relative to this test file
const __dirname = dirname(fileURLToPath(import.meta.url));
const seedJaPath = join(__dirname, '../../seed/ja/kanji');
const seedZhPath = join(__dirname, '../../seed/zh/simplified');

async function loadAsset(path: string): Promise<StrokeAsset> {
  const content = await readFile(path, 'utf-8');
  return JSON.parse(content) as StrokeAsset;
}

describe('validateStrokeAsset', () => {
  it('validates a Japanese seed asset (一)', async () => {
    const asset = await loadAsset(join(seedJaPath, '4e00.json'));
    const result = validateStrokeAsset(asset, 'seed/ja/kanji/4e00.json');

    expect(result.valid).toBe(true);
    expect(result.issues).toHaveLength(0);
    expect(result.file).toBe('seed/ja/kanji/4e00.json');
  });

  it('validates a Japanese seed asset (二)', async () => {
    const asset = await loadAsset(join(seedJaPath, '4e8c.json'));
    const result = validateStrokeAsset(asset, 'seed/ja/kanji/4e8c.json');

    expect(result.valid).toBe(true);
    expect(result.issues).toHaveLength(0);
    expect(asset.strokeCount).toBe(2);
    expect(asset.strokes).toHaveLength(2);
  });

  it('validates a Chinese simplified seed asset', async () => {
    const asset = await loadAsset(join(seedZhPath, 'U+4E00.json'));
    const result = validateStrokeAsset(asset, 'seed/zh/simplified/U+4E00.json');

    expect(result.valid).toBe(true);
    expect(result.issues).toHaveLength(0);
    expect(asset.languageCode).toBe('zh');
  });

  it('detects stroke count mismatch', async () => {
    const asset = await loadAsset(join(seedJaPath, '4e00.json'));
    // Corrupt: declare wrong stroke count
    asset.strokeCount = 5;
    const result = validateStrokeAsset(asset, 'test.json');

    expect(result.valid).toBe(false);
    expect(result.issues).toHaveLength(1);
    expect(result.issues[0]!.code).toBe('STROKE_COUNT_MISMATCH');
    expect(result.issues[0]!.message).toContain('5');
  });

  it('detects empty centerline', async () => {
    const asset = await loadAsset(join(seedJaPath, '4e00.json'));
    // Corrupt: empty centerline
    asset.strokes[0]!.centerline = [];
    const result = validateStrokeAsset(asset, 'test.json');

    expect(result.valid).toBe(false);
    expect(result.issues).toHaveLength(1);
    expect(result.issues[0]!.code).toBe('EMPTY_CENTERLINE');
    expect(result.issues[0]!.strokeIndex).toBe(0);
  });

  it('detects coordinates out of bounds', async () => {
    const asset = await loadAsset(join(seedJaPath, '4e00.json'));
    // Corrupt: coordinate outside [0,1]
    asset.strokes[0]!.centerline[0]!.x = 1.5;
    const result = validateStrokeAsset(asset, 'test.json');

    expect(result.valid).toBe(false);
    expect(result.issues).toHaveLength(1);
    expect(result.issues[0]!.code).toBe('COORDINATES_OUT_OF_BOUNDS');
    expect(result.issues[0]!.strokeIndex).toBe(0);
  });

  it('detects invalid Unicode sequence', async () => {
    const asset = await loadAsset(join(seedJaPath, '4e00.json'));
    // Corrupt: invalid Unicode format
    asset.unicodeSequence = 'INVALID';
    const result = validateStrokeAsset(asset, 'test.json');

    expect(result.valid).toBe(false);
    expect(result.issues).toHaveLength(1);
    expect(result.issues[0]!.code).toBe('INVALID_UNICODE');
  });

  it('detects missing source metadata', async () => {
    const asset = await loadAsset(join(seedJaPath, '4e00.json'));
    // Corrupt: remove source
    delete asset.source;
    const result = validateStrokeAsset(asset, 'test.json');

    expect(result.valid).toBe(false);
    expect(result.issues).toHaveLength(1);
    expect(result.issues[0]!.code).toBe('MISSING_SOURCE');
  });

  it('detects missing license in source', async () => {
    const asset = await loadAsset(join(seedJaPath, '4e00.json'));
    // Corrupt: remove license
    if (asset.source) {
      delete asset.source.license;
    }
    const result = validateStrokeAsset(asset, 'test.json');

    expect(result.valid).toBe(false);
    expect(result.issues).toHaveLength(1);
    expect(result.issues[0]!.code).toBe('MISSING_LICENSE');
  });

  it('detects missing anchors', async () => {
    const asset = await loadAsset(join(seedJaPath, '4e00.json'));
    // Corrupt: remove start anchor
    delete asset.strokes[0]!.startAnchor;
    const result = validateStrokeAsset(asset, 'test.json');

    expect(result.valid).toBe(false);
    expect(result.issues).toHaveLength(1);
    expect(result.issues[0]!.code).toBe('MISSING_ANCHORS');
    expect(result.issues[0]!.strokeIndex).toBe(0);
  });

  it('detects stroke index mismatch', async () => {
    const asset = await loadAsset(join(seedJaPath, '4e8c.json'));
    // Corrupt: wrong stroke index
    asset.strokes[1]!.index = 5;
    const result = validateStrokeAsset(asset, 'test.json');

    expect(result.valid).toBe(false);
    expect(result.issues).toHaveLength(1);
    expect(result.issues[0]!.code).toBe('STROKE_INDEX_MISMATCH');
    expect(result.issues[0]!.strokeIndex).toBe(1);
  });

  it('detects invalid coordinate system', async () => {
    const asset = await loadAsset(join(seedJaPath, '4e00.json'));
    // Corrupt: zero width
    asset.coordinateSystem.width = 0;
    const result = validateStrokeAsset(asset, 'test.json');

    expect(result.valid).toBe(false);
    expect(result.issues).toHaveLength(1);
    expect(result.issues[0]!.code).toBe('INVALID_COORDINATE_SYSTEM');
  });

  it('detects missing glyph', async () => {
    const asset = await loadAsset(join(seedJaPath, '4e00.json'));
    // Corrupt: empty glyph
    asset.glyph = '';
    const result = validateStrokeAsset(asset, 'test.json');

    expect(result.valid).toBe(false);
    expect(result.issues).toHaveLength(1);
    expect(result.issues[0]!.code).toBe('MISSING_GLYPH');
  });
});

describe('renderStrokePreview', () => {
  it('renders preview for Japanese seed asset', async () => {
    const asset = await loadAsset(join(seedJaPath, '4e00.json'));
    const preview = renderStrokePreview(asset);

    expect(preview).toContain('Character: 一');
    expect(preview).toContain('U+4E00');
    expect(preview).toContain('Strokes: 1');
    expect(preview).toContain('Dataset: seed-2026.01');
    expect(preview).toContain('Legend:');
    expect(preview).toContain('Stroke details:');
  });

  it('renders preview with correct dimensions', async () => {
    const asset = await loadAsset(join(seedJaPath, '4e8c.json'));
    const preview = renderStrokePreview(asset, 40, 20);
    const lines = preview.split('\n');

    // Should have border lines
    expect(lines.some((l) => l.startsWith('+') && l.endsWith('+'))).toBe(true);
    // Should have header
    expect(preview).toContain('='.repeat(42));
  });

  it('includes stroke character legend', async () => {
    const asset = await loadAsset(join(seedJaPath, '4e8c.json'));
    const preview = renderStrokePreview(asset);

    expect(preview).toContain('0 = Stroke 0');
    expect(preview).toContain('1 = Stroke 1');
  });

  it('includes anchor markers', async () => {
    const asset = await loadAsset(join(seedJaPath, '4e00.json'));
    const preview = renderStrokePreview(asset);

    expect(preview).toContain('S = Start anchor');
    expect(preview).toContain('E = End anchor');
  });
});
