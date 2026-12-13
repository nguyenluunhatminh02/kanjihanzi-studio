import { describe, expect, it } from 'vitest';

import type { CharacterStrokeData, ReferenceStroke } from '../format';
import {
  parseUnicodeSequence,
  validateStrokeData,
  validateUnicodeSequence,
} from '../validate';

function makeStroke(overrides: Partial<ReferenceStroke> = {}): ReferenceStroke {
  return {
    index: 0,
    centerline: [
      { x: 0, y: 0 },
      { x: 1, y: 1 },
    ],
    startAnchor: { x: 0, y: 0 },
    endAnchor: { x: 1, y: 1 },
    directionVerified: false,
    qualityStatus: 'UNVERIFIED',
    ...overrides,
  };
}

function makeData(overrides: Partial<CharacterStrokeData> = {}): CharacterStrokeData {
  return {
    characterId: 'char-1',
    scriptVariant: 'CHINESE_SIMPLIFIED',
    writingStandard: 'GB',
    datasetVersion: 'v1',
    coordinateSystem: { width: 1024, height: 1024 },
    strokeCount: 1,
    strokes: [makeStroke()],
    ...overrides,
  };
}

function codes(result: { issues: Array<{ code: string }> }): string[] {
  return result.issues.map((issue) => issue.code);
}

describe('validateUnicodeSequence', () => {
  it('accepts U+ tokens and literal character sequences', () => {
    expect(validateUnicodeSequence('U+4E00')).toBeNull();
    expect(validateUnicodeSequence('U+4E00 U+3042')).toBeNull();
    expect(validateUnicodeSequence('一')).toBeNull();
    expect(validateUnicodeSequence('U+1F600')).toBeNull();
  });

  it('rejects missing, empty and malformed sequences', () => {
    expect(validateUnicodeSequence(undefined)).toMatch(/missing/);
    expect(validateUnicodeSequence('')).toMatch(/missing/);
    expect(validateUnicodeSequence('   ')).toMatch(/missing/);
    expect(validateUnicodeSequence('U+ZZZZ')).toMatch(/Invalid Unicode token/);
    expect(validateUnicodeSequence('U+D800')).toMatch(/Invalid Unicode code point/);
    expect(validateUnicodeSequence('U+110000')).toMatch(/Invalid Unicode code point/);
  });
});

describe('parseUnicodeSequence', () => {
  it('parses both accepted notations into code points', () => {
    expect(parseUnicodeSequence('U+4E00 U+3042')).toEqual([0x4e00, 0x3042]);
    expect(parseUnicodeSequence('一')).toEqual([0x4e00]);
    expect(parseUnicodeSequence('U+ZZZZ')).toBeNull();
  });
});

describe('validateStrokeData', () => {
  it('accepts a well-formed asset with full context', () => {
    const result = validateStrokeData(makeData(), {
      character: {
        id: 'char-1',
        glyph: '一',
        unicodeSequence: 'U+4E00',
        languageCode: 'zh',
        strokeCount: 1,
      },
      source: { name: 'synthetic-seed', license: 'CC0-1.0' },
      renderable: true,
    });
    expect(result).toEqual({ valid: true, issues: [] });
  });

  it('accepts geometry-only validation without context', () => {
    expect(validateStrokeData(makeData())).toEqual({ valid: true, issues: [] });
  });

  it('flags an invalid Unicode sequence', () => {
    const result = validateStrokeData(makeData(), {
      character: { unicodeSequence: 'U+NOPE', languageCode: 'zh' },
    });
    expect(result.valid).toBe(false);
    expect(codes(result)).toContain('INVALID_UNICODE_SEQUENCE');
  });

  it('flags a missing Unicode sequence when character context is present', () => {
    const result = validateStrokeData(makeData(), { character: { languageCode: 'zh' } });
    expect(codes(result)).toContain('INVALID_UNICODE_SEQUENCE');
  });

  it('flags missing language or script variant', () => {
    const noLanguage = validateStrokeData(makeData(), { character: { unicodeSequence: 'U+4E00' } });
    expect(codes(noLanguage)).toContain('MISSING_LANGUAGE_OR_SCRIPT');

    const badScript = validateStrokeData(
      makeData({ scriptVariant: 'KOREAN' as CharacterStrokeData['scriptVariant'] }),
    );
    expect(codes(badScript)).toContain('MISSING_LANGUAGE_OR_SCRIPT');
  });

  it('flags stroke count mismatches against character metadata and internal count', () => {
    const vsMetadata = validateStrokeData(makeData({ strokeCount: 2, strokes: [makeStroke()] }), {
      character: { strokeCount: 3 },
    });
    expect(codes(vsMetadata)).toContain('STROKE_COUNT_MISMATCH');

    const vsStrokes = validateStrokeData(
      makeData({ strokeCount: 3, strokes: [makeStroke()] }),
    );
    expect(codes(vsStrokes)).toContain('STROKE_COUNT_MISMATCH');
  });

  it('flags non-positive or non-integer stroke counts', () => {
    expect(codes(validateStrokeData(makeData({ strokeCount: 0, strokes: [] })))).toContain(
      'STROKE_COUNT_MISMATCH',
    );
  });

  it('flags invalid coordinate systems', () => {
    const result = validateStrokeData(
      makeData({ coordinateSystem: { width: 0, height: 100 } }),
    );
    expect(codes(result)).toContain('INVALID_COORDINATE_SYSTEM');
  });

  it('flags empty centerlines, single-point centerlines and missing anchors', () => {
    const empty = validateStrokeData(
      makeData({ strokes: [makeStroke({ centerline: [] })] }),
    );
    expect(codes(empty)).toContain('EMPTY_CENTERLINE');

    const single = validateStrokeData(
      makeData({ strokes: [makeStroke({ centerline: [{ x: 0, y: 0 }] })] }),
    );
    expect(codes(single)).toContain('INVALID_STROKE_GEOMETRY');

    const missingAnchor = validateStrokeData(
      makeData({
        strokes: [
          makeStroke({
            // eslint-disable-next-line @typescript-eslint/no-explicit-any
            startAnchor: undefined as any,
          }),
        ],
      }),
    );
    expect(codes(missingAnchor)).toContain('MISSING_ANCHORS');
  });

  it('flags coordinates outside the normalized range', () => {
    const result = validateStrokeData(
      makeData({
        strokes: [
          makeStroke({
            centerline: [
              { x: 0, y: 0 },
              { x: 1.5, y: 0.5 },
            ],
            endAnchor: { x: 1.5, y: 0.5 },
          }),
        ],
      }),
    );
    expect(codes(result)).toContain('COORDINATES_OUT_OF_BOUNDS');
  });

  it('flags non-finite coordinates as invalid geometry', () => {
    const result = validateStrokeData(
      makeData({
        strokes: [
          makeStroke({
            centerline: [
              { x: 0, y: 0 },
              { x: Number.NaN, y: 1 },
            ],
          }),
        ],
      }),
    );
    expect(codes(result)).toContain('INVALID_STROKE_GEOMETRY');
  });

  it('flags stroke index mismatches', () => {
    const result = validateStrokeData(
      makeData({
        strokeCount: 2,
        strokes: [makeStroke({ index: 0 }), makeStroke({ index: 0 })],
      }),
    );
    expect(codes(result)).toContain('STROKE_INDEX_MISMATCH');
  });

  it('flags empty and unparseable outline paths', () => {
    const empty = validateStrokeData(
      makeData({ strokes: [makeStroke({ outlinePath: '  ' })] }),
    );
    expect(codes(empty)).toContain('MALFORMED_OUTLINE');

    const broken = validateStrokeData(
      makeData({ strokes: [makeStroke({ outlinePath: 'M0 0 L' })] }),
    );
    expect(codes(broken)).toContain('MALFORMED_OUTLINE');
  });

  it('accepts a parseable outline path', () => {
    const result = validateStrokeData(
      makeData({ strokes: [makeStroke({ outlinePath: 'M0 0 L100 100' })] }),
    );
    expect(result.valid).toBe(true);
  });

  it('flags direction metadata without a verification status', () => {
    const result = validateStrokeData(
      makeData({
        strokes: [
          makeStroke({
            // eslint-disable-next-line @typescript-eslint/no-explicit-any
            directionVerified: 'yes' as any,
          }),
        ],
      }),
    );
    expect(codes(result)).toContain('INVALID_DIRECTION_STATUS');
  });

  it('flags an invalid quality status', () => {
    const result = validateStrokeData(
      makeData({
        strokes: [
          makeStroke({
            // eslint-disable-next-line @typescript-eslint/no-explicit-any
            qualityStatus: 'GOLD' as any,
          }),
        ],
      }),
    );
    expect(codes(result)).toContain('INVALID_DIRECTION_STATUS');
  });

  it('flags assets that cannot be rendered in the preview tool', () => {
    const result = validateStrokeData(makeData(), { renderable: false });
    expect(codes(result)).toContain('ASSET_NOT_RENDERABLE');
    expect(validateStrokeData(makeData(), { renderable: true }).valid).toBe(true);
    expect(validateStrokeData(makeData(), {}).valid).toBe(true);
  });

  it('flags incomplete source and license metadata', () => {
    const missingBoth = validateStrokeData(makeData(), { source: {} });
    expect(codes(missingBoth)).toContain('MISSING_SOURCE_METADATA');

    const missingLicense = validateStrokeData(makeData(), { source: { name: 'ds' } });
    expect(codes(missingLicense)).toContain('MISSING_SOURCE_METADATA');

    expect(
      validateStrokeData(makeData(), { source: { name: 'ds', license: 'CC0' } }).valid,
    ).toBe(true);
  });

  it('flags identity mismatches between glyph, Unicode sequence and asset id', () => {
    const wrongId = validateStrokeData(makeData(), { character: { id: 'char-2' } });
    expect(codes(wrongId)).toContain('ASSET_IDENTITY_MISMATCH');

    const wrongGlyph = validateStrokeData(makeData(), {
      character: { glyph: '一', unicodeSequence: 'U+4E8C' },
    });
    expect(codes(wrongGlyph)).toContain('ASSET_IDENTITY_MISMATCH');
  });

  it('reports malformed runtime input instead of throwing', () => {
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    const result = validateStrokeData(undefined as any);
    expect(result.valid).toBe(false);
    expect(codes(result)).toContain('INVALID_STROKE_GEOMETRY');

    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    const noStrokes = validateStrokeData({ ...makeData(), strokes: undefined } as any);
    expect(noStrokes.valid).toBe(false);
    expect(codes(noStrokes)).toContain('INVALID_STROKE_GEOMETRY');
  });

  it('collects every issue rather than stopping at the first', () => {
    const result = validateStrokeData(
      makeData({
        strokeCount: 5,
        coordinateSystem: { width: -1, height: -1 },
        strokes: [makeStroke({ index: 9, centerline: [] })],
      }),
      { renderable: false, source: {} },
    );
    expect(result.valid).toBe(false);
    expect(result.issues.length).toBeGreaterThanOrEqual(4);
    expect(codes(result)).toEqual(
      expect.arrayContaining([
        'INVALID_COORDINATE_SYSTEM',
        'STROKE_COUNT_MISMATCH',
        'EMPTY_CENTERLINE',
        'STROKE_INDEX_MISMATCH',
        'ASSET_NOT_RENDERABLE',
        'MISSING_SOURCE_METADATA',
      ]),
    );
  });
});
